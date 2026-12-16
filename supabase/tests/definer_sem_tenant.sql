-- =============================================================
-- Roteiro de teste: DEFINER SEM TENANT — a TRAVA da F52 (migration 0132)
-- =============================================================
-- POR QUE ELE EXISTE
--
-- `catalogo_secdef.sql` (F48) já enumera as 48 `security definer` de `public` e prova que
-- nenhuma escapa da classificação, que nenhuma tem overload e que `search_path` está travado
-- em todas. O que ELE NÃO PROVA — e não devia, por Decisão 2 (uma fonte por fato) — é a
-- pergunta da F52: dentre as que RECEBEM alguma identidade do lado de fora (o id de um
-- ativo, de um usuário, de uma filial, o caminho de um arquivo), quais CONFEREM ESCOPO antes
-- de agir, e quais só existem porque, hoje, com uma empresa só, não há escopo nenhum para
-- conferir? Na virada multiempresa (F62→F65) é exatamente esta classe de função que vira a
-- porta entre um administrador e o dado do vizinho — e até a F52 ninguém a enumerava.
--
-- ⚠ LISTA IRMÃ, FATO DIFERENTE (F59). `k_excecoes_predicado`, em `catalogo_policies.sql`,
-- também cita `estorno_item_coerente`, `termo_ancora_coerente` e `pode_ler_arquivo_termo` —
-- mas pergunta outra coisa: se a POLICY passa dado da linha para uma função (a doutrina do
-- predicado, emenda F59 da MATRIZ-REGRAS). Esta pergunta se a `security definer` confere
-- escopo NO CORPO. Por isso são duas listas, e mexer numa não dispensa decidir a outra.
--
-- Este arquivo NÃO corrige nada: ele é a fotografia de HOJE (pós-0132), o que é o suficiente
-- para pegar a regressão real — uma `security definer` nova que recebe id do cliente e nasce
-- sem citar NENHUMA das guardas de escopo, e some no ruído das outras 47.
--
-- A FORMA — HÍBRIDO, Decisão 5 de `docs/PLAN-F52.md`
--
-- Nem lista fixa pura (envelhece: a ficha original desta fase foi escrita contra um
-- inventário de 37 que já virou 48), nem derivação pura (produz FALSO POSITIVO em
-- `estorno_item_coerente`/`termo_ancora_coerente` — que recebem id, são alcançáveis, e
-- SOZINHAS não protegem nada porque a autorização real está ANDada ao lado, na MESMA
-- expressão da policy — e FALSO NEGATIVO em `pode_escrever_arquivo_termo`, que não chama
-- nenhuma primitiva: DELEGA para `pode_escrever_termo()`). A forma final:
--
--   (i)  o UNIVERSO sai do catálogo — `pg_proc where prosecdef` em `public` — filtrado por
--        DOIS fatos medidos, nunca afirmados: (a) recebe algum parâmetro de tipo `uuid`,
--        `uuid[]`, `smallint` (a filial) OU `text` (caminho/nome — `p_backup_path`,
--        `pode_escrever_arquivo_termo(p_nome text)` — o TEXT CONTA, é requisito explícito
--        desta ordem); e (b) é `has_function_privilege('authenticated', …, 'execute')`. Uma
--        função fechada nos quatro papéis (as 8 auxiliares do import, `exigir_gestao_de`,
--        `existe_outro_admin_ativo`, `exigir_dev_para_destruir`, `rotulo_alcance_reset`,
--        `exigir_identidade_livre_na_filial`, e as três novas da 0132) não é alcançável
--        por `/rest/v1/rpc/*` com sessão comum — quem a protege é o CHAMADOR, que por sua
--        vez está neste universo (ou não precisa estar, se ele mesmo for INVOKER — outra
--        história, de `catalogo_secdef.sql` §6).
--   (ii) esse universo é comparado, nos DOIS SENTIDOS (`1a`/`1b`), contra duas listas
--        NOMINAIS: `k_escopo_ok` (as que se defendem sozinhas — chamam `e_admin_na`/`e_dev_na`/
--        `pode_escrever_filial`/`pode_escrever_termo`/`exigir_gestao_de`/
--        `exigir_dev_para_destruir` por dentro, OU DELEGAM para uma que chama) e
--        `k_escopo_excecao` (as exceções, UMA POR FUNÇÃO, com o MOTIVO e a MIGRATION que a
--        criou — conferidos por dados, não por comentário: a asserção `2` lê os arrays
--        paralelos `k_escopo_excecao_migracao`/`k_escopo_excecao_motivo`, não o texto do
--        arquivo, porque SQL não lê o próprio `.sql`).
--
-- REPROVA POR FUNÇÃO NOMEADA, NUNCA POR PREFIXO (asserção `3`). As CINCO RPCs de gestão de
-- conta (`apagar_usuario`, `definir_papel_usuario`, `definir_status_usuario`,
-- `definir_vinculos_usuario`, `encerrar_sessoes_usuario`) citam `exigir_gestao_de` no corpo
-- — então um critério que procurasse a SUBSTRING `exigir_` no corpo (em vez de conferir, por
-- NOME, que a função chama uma das seis primitivas de escopo) as marcaria "ok" por
-- coincidência de prefixo, sem checar se a chamada é para uma primitiva REAL. A prova de que
-- essa substituição seria errada mora na própria asserção `3`.
--
-- A SABOTAGEM — a trava nasce VERDE por natureza (é varredura de catálogo limpo). A última
-- asserção CRIA uma `security definer` FICTÍCIA — recebe `uuid`, é alcançável por
-- `authenticated`, e não está em nenhuma das duas listas — e prova que a MESMA consulta da
-- `1a` a ACUSA. É o equivalente, para um roteiro que nasce verde, do "nasceu vermelha" que
-- a F51 exigiu de `import-uma-porta.test.ts`.
--
-- ESCREVE (a sabotagem cria e concede EXECUTE numa função real, via `EXECUTE` — DDL não é
-- statement de PL/pgSQL puro), então este roteiro — ao contrário de `catalogo_secdef.sql`,
-- que é só leitura — roda inteiro dentro de `begin; … rollback;`: nada sobra no banco.
--
-- Mesmo padrão dos demais roteiros da pasta:
--   NOTICE  '✓ ...'  quando a invariante bate
--   WARNING '✗ ...'  quando NÃO bate (o job `banco-sem-docker` falha em qualquer `WARNING: ✗`)
--
-- Ver `docs/PLAN-F52.md` §2 Decisão 5 (a forma) e `supabase/tests/catalogo_secdef.sql` (o
-- molde da tabela-verdade e da varredura de `prosecdef`/`search_path`/alcance de `anon` —
-- este arquivo NÃO repete aquelas três varreduras; Decisão 2, uma fonte por fato).
-- =============================================================

begin;

do $$
declare
  v_ok     int := 0;   -- quantas asserções passaram
  v_falhas int := 0;   -- quantas falharam (a linha FIM soma as duas)
  v_cnt    bigint;
  v_univ   bigint;
  v_lista  text;
  v_bool   boolean;
  v_bool2  boolean;
  v_i      int;
  v_bad    int;
  v_chamam text;

  -- -----------------------------------------------------------------------
  -- F69B (dezembro/2026) — A CATRACA DA EMPRESA LEGADA NO CATÁLOGO (a asserção 4c).
  -- A lista PERMANENTE de quem CHAMA `empresa_legada()` no código é VAZIA: nenhuma função de `public` depende da WAP
  -- como empresa-padrão (a plataforma saiu de `membros` na 0230, e com ela os últimos oito chamadores). E o LITERAL do uuid
  -- da WAP só aparece em duas funções: a que o devolve e a que o usa para o modelo de termo. Os dois arrays abaixo são
  -- lidos COMO TEXTO por um teste de mesa (src/lib/auth/legada-permanente.ts compara) — escritos exatamente assim.
  -- -----------------------------------------------------------------------
  k_chamam_empresa_legada text[] := array[]::text[];
  k_literal_da_wap text[] := array['empresa_legada','empresas_com_modelo_de_termo'];

  -- -----------------------------------------------------------------------
  -- k_escopo_ok — as 18 que RECEBEM id do cliente, são alcançáveis por `authenticated`,
  -- e SE DEFENDEM SOZINHAS: chamam uma das seis primitivas de escopo por dentro, ou
  -- delegam para uma que chama. Medidas em 08/09/2026 lendo o CORPO de cada uma nas
  -- migrations 0001→0132 (não por suposição de nome).
  -- -----------------------------------------------------------------------
  k_escopo_ok text[] := array[
    -- F67 (0185): as CINCO PRIMITIVAS POR EMPRESA — a base de `k_primitivas_por_empresa` (abaixo). Recebem a empresa
    -- (e a filial) do cliente e respondem SÓ sobre quem chama naquela empresa: a empresa é testada ANTES do cargo e o
    -- argumento nulo fecha. Toda outra função desta lista tem de chamar uma delas (asserção 4).
    'papel_na_empresa', 'e_admin_na', 'e_dev_na', 'pode_escrever_na', 'pode_escrever_unidade',
    -- Desde a F67 (0186) ela DELEGA a `pode_escrever_unidade(<empresa da filial>, fid)` — responde pela empresa da
    -- filial; antes decidia por `papel_atual()` (a ponte da F62) e dava `true` a dev/admin em qualquer filial.
    'pode_escrever_filial',
    -- Gestão de conta (0074/0132): as CINCO citam `exigir_gestao_de(p_alvo, …)` no corpo
    -- — UMA condição protege as cinco, porque as cinco passam por ali
    -- (0074:162,206,251,304,371).
    'apagar_usuario', 'definir_papel_usuario', 'definir_status_usuario',
    'definir_vinculos_usuario', 'encerrar_sessoes_usuario',
    -- Termo (0069): `pode_escrever_arquivo_termo` DELEGA para `pode_escrever_termo()`, que
    -- por sua vez chama `e_admin_na(p_empresa)` ou `pode_escrever_filial(a.filial_id)` — a filial REAL
    -- do ativo lida em `ativos`, nunca a que o cliente declarasse.
    -- F67B (16/11/2026): o degenerado passa a decidir pela empresa DA LINHA —
    -- `pode_escrever_termo(p_empresa, p_ativo_ids)` chama `e_admin_na(p_empresa)` —, e
    -- `pode_ler_arquivo_termo` SAI das exceções: lê pelo JOIN com `termos_gerados`
    -- (`papel_na_empresa(t.empresa_id)` da linha que referencia o nome).
    'pode_escrever_arquivo_termo', 'pode_escrever_termo', 'pode_ler_arquivo_termo',
    -- Zona destrutiva (0082→0110): cada uma chama `exigir_dev_para_destruir(p_justificativa)`
    -- por dentro, ANTES de qualquer efeito.
    'apagar_ativo', 'apagar_item', 'apagar_movimentacao', 'forcar_estado_ativo',
    'forcar_saldo_item', 'previa_reset', 'resetar_acervo', 'resetar_itens',
    -- Mesa de conflitos (0093→0132): chama `e_admin()` (0093) e, desde a 0132, também
    -- `exigir_ativos_da_empresa(v_ids)` — depois da etapa 3 do lock, fora da janela
    -- `estoque.dev_destrutivo`.
    'apagar_ativos_conflito_filiais',
    -- Import de startup (0032→0132): chama `e_admin()` (0064) e, desde a 0132, também
    -- `pode_escrever_filial(v_filial)` — em CONJUNÇÃO, antes do advisory lock.
    'importar_ativos_substituir',
    -- F68 (0211): a GESTÃO DAS SENHAS DE VISUALIZAÇÃO por empresa — as três chamam `e_admin_na(p_empresa)` ANTES de
    -- qualquer efeito e só tocam a linha cujo empresa_id é a informada. (As duas PORTAS da 0212 ficam FORA deste universo:
    -- não são executáveis por authenticated — só por anon —, e o par nominal delas mora em catalogo_secdef.sql, 4a/4b.)
    'senha_acesso_criar', 'senha_acesso_conferir', 'senha_acesso_definir_status',
    -- F69 (01/12/2026, 0219/0220): as SEIS com parâmetro da identidade por empresa — cada uma guarda a empresa INFORMADA por
    -- uma primitiva por empresa antes de qualquer efeito (e_admin_na; exigir_gestao_de; e_dev_na) e nunca cita a legada.
    -- (perfis_de_colegas não tem parâmetro: fora deste universo, como as funções de conjunto.)
    'conta_por_email', 'contas_da_empresa', 'senhas_acesso_da_empresa', 'vincular_conta',
    'definir_situacao_na_empresa', 'conferir_troca_de_email',
    -- F70 (07/12/2026, 0231): a `contexto_da_sessao` (a empresa da sessão) saiu na contração da F70B (0241); a substituta, abaixo, tem o
    -- mesmo contrato.
    -- F70B (08/12/2026, 0238): o mesmo contrato com a marca, a régua e o termo (as colunas novas vêm da MESMA linha de empresas que o
    -- conjunto alcançável já escolheu; `p_empresa` só seleciona, como na 0231).
    'contexto_com_marca',
    -- F70C (09/12/2026, 0244–0246): as TRÊS com parâmetro da governança na tela que guardam a empresa INFORMADA por uma
    -- primitiva por empresa antes de qualquer efeito — dominios_da_empresa e login_bloqueado_desejado por e_admin_na(p_empresa);
    -- tirar_da_empresa pela guarda comum exigir_gestao_de (que chama e_admin_na/e_dev_na). As duas ESCRITAS de domínio são da
    -- plataforma e moram em k_escopo_excecao (a guarda não é por empresa).
    'dominios_da_empresa', 'login_bloqueado_desejado', 'tirar_da_empresa',
    -- F71 (09/12/2026, 0248): versoes_visiveis_desde guarda a empresa INFORMADA por papel_na_empresa(p_empresa) não nulo ANTES
    -- de ler empresas (membro ativo dela, ou a plataforma numa empresa que existe); 42501 para o resto, nunca a data.
    'versoes_visiveis_desde'
  ];

  -- -----------------------------------------------------------------------
  -- k_escopo_excecao — as TRÊS exceções, cada uma com motivo E migration num par de
  -- arrays PARALELOS (não em comentário: a asserção `2` confere DADOS, porque SQL não lê
  -- o próprio arquivo `.sql`).
  -- -----------------------------------------------------------------------
  k_escopo_excecao          text[] := array[
    'estorno_item_coerente', 'termo_ancora_coerente', 'registrar_limpeza_termos_sem_linha',
    'acrescentar_dominio_da_empresa', 'retirar_dominio_da_empresa',
    -- F73 (11/12/2026, 0261–0264): as cinco da PLATAFORMA da rede do piloto que recebem id ou texto do cliente
    'pedir_snapshot', 'nascer_empresa', 'remover_empresa', 'previa_do_expurgo', 'expurgar_retidos'
  ];
  k_escopo_excecao_migracao text[] := array['0068', '0069', '0196', '0244', '0244', '0261', '0262', '0263', '0264', '0264'];
  k_escopo_excecao_motivo   text[] := array[
    --   · estorno_item_coerente (0068) — recebe id do cliente e é alcançável, mas SOZINHA
    --     não protege nada: a autorização real está ANDada ao lado, na MESMA expressão da
    --     policy (desde a F66, a forma de pares sobre `unidades_de_escrita()` em conjunção
    --     com o recorte de empresa). F67: e a EMPRESA dos ids é garantida pela FK composta
    --     da F65 (o lançamento estornado é da empresa do estorno). Reprová-la seria reprovar
    --     código seguro.
    'recebe id do cliente e é alcançável por authenticated, mas SOZINHA não protege nada: a autorização real está ANDada ao lado, na MESMA expressão da policy (os pares de unidades_de_escrita() e o recorte de empresa da F66), e a empresa do lançamento estornado é a do estorno pela FK composta da F65 (F67). Reprová-la seria reprovar código seguro.',
    --   · termo_ancora_coerente (0069) — idem: recebe uuid[] duas vezes e é alcançável,
    --     mas a autorização real está ANDada ao lado, na MESMA expressão da policy, junto
    --     com pode_escrever_termo() e o recorte de empresa. Sozinha, ela só confere
    --     COERÊNCIA de dados (o ativo pertence à movimentação). F67: a empresa dos ids é a
    --     do termo pelo gatilho `termos_gerados_ids_da_empresa` (0173).
    'idem estorno_item_coerente: recebe uuid[] duas vezes e é alcançável, mas a autorização real está ANDada ao lado, na MESMA expressão da policy, junto com pode_escrever_termo() e o recorte de empresa; a empresa dos ids é a do termo pelo gatilho termos_gerados_ids_da_empresa (0173, F67). Sozinha, ela só confere COERÊNCIA de dados, nunca CARGO nem FILIAL.',
    --   · registrar_limpeza_termos_sem_linha (0196, F67B) — recebe text (a raiz da cópia, a
    --     confirmação, a justificativa) e é alcançável, mas o objeto que ela trata NÃO TEM
    --     EMPRESA: um .docx sem linha de termos_gerados não pertence a ninguém. A guarda é a
    --     PLATAFORMA (e_plataforma(), decisão 13/11-1 "dev sou só eu"), não uma primitiva por
    --     empresa; a raiz é conferida por forma fechada (orfao/<carimbo>) e a lista é medida no
    --     banco, nunca vinda do cliente.
    'recebe text (a raiz, a confirmação, a justificativa) e é alcançável, mas o objeto que trata NÃO TEM EMPRESA: um .docx sem linha de termos_gerados não pertence a ninguém. A guarda é a PLATAFORMA (e_plataforma(), decisão 13/11-1 do Johnny), não uma primitiva por empresa; a raiz é conferida por forma fechada e a lista dos arquivos é medida no banco, nunca vinda do cliente (F67B).',
    --   · acrescentar_dominio_da_empresa (0244, F70C) — recebe a empresa (uuid) e o domínio (text) e é alcançável, mas a
    --     escrita de domínio é SÓ da PLATAFORMA (decisão 09/12-2 do Johnny: o administrador da empresa lê, nunca escreve); a
    --     guarda é e_plataforma(), não uma primitiva por empresa — a plataforma alcança toda empresa. A empresa informada é
    --     conferida contra public.empresas (P0002) e a trilha vai na mesma transação, na empresa ALVO.
    'recebe a empresa (uuid) e o domínio (text) e é alcançável, mas a escrita de domínio é SÓ da PLATAFORMA (decisão 09/12-2 do Johnny: o administrador da empresa lê, nunca escreve). A guarda é e_plataforma(), não uma primitiva por empresa — a plataforma alcança toda empresa; a empresa informada é conferida contra public.empresas (P0002), a forma é o CHECK da tabela e a trilha vai na mesma transação, na empresa alvo (F70C).',
    --   · retirar_dominio_da_empresa (0244, F70C) — idem: só a plataforma; o último domínio da empresa não sai (22023).
    'idem acrescentar_dominio_da_empresa: recebe a empresa (uuid) e o domínio (text), mas só a PLATAFORMA retira domínio (e_plataforma(), decisão 09/12-2 do Johnny); a empresa informada é conferida contra public.empresas, o último domínio da empresa não sai (22023) sob a trava por empresa, e a trilha vai na mesma transação (F70C).',
    --   · pedir_snapshot (0261, F73)
    'recebe a empresa (uuid) e o motivo (text) e é alcançável, mas o pedido de snapshot é SÓ da PLATAFORMA (a rede do piloto, decisão 11/12-2 do Johnny): a guarda é e_plataforma() antes de qualquer leitura, não uma primitiva por empresa — a plataforma alcança toda empresa; a empresa é conferida contra public.empresas (P0002) e o motivo por lista fechada (F73).',
    --   · nascer_empresa (0262, F73)
    'recebe os textos da empresa nova (slug, nome, sigla, cor, domínio, filial) e é alcançável, mas criar empresa é SÓ da PLATAFORMA (decisão 11/12-2 do Johnny): a guarda é e_plataforma() antes de qualquer leitura; não há empresa a recortar (ela nasce aqui), a forma é a dos CHECKs das tabelas e a confirmação é o slug (F73).',
    --   · remover_empresa (0263, F73)
    'recebe a empresa (uuid), o snapshot (uuid) e a confirmação (text) e é alcançável, mas remover empresa é SÓ da PLATAFORMA: a guarda é e_plataforma() antes de qualquer leitura; recusa a de origem, membro de outra empresa e a falta do snapshot antes_de_remover dela com o hash de agora, e a confirmação é o slug (F73).',
    --   · previa_do_expurgo (0264, F73)
    'recebe a empresa (uuid), a categoria, o corte e o titular e é alcançável, mas o expurgo é SÓ da PLATAFORMA (decisão 11/12-4 do Johnny): a guarda é e_plataforma() antes de qualquer leitura; a categoria é lista fechada e a prévia só conta, nunca escreve (F73).',
    --   · expurgar_retidos (0264, F73)
    'idem previa_do_expurgo: só a PLATAFORMA expurga (e_plataforma() antes de qualquer leitura), a categoria é lista fechada, a confirmação é o total da prévia e a trilha vai na mesma transação, na empresa ou na trilha da plataforma (F73).'
    --   · pode_ler_arquivo_termo (0186) SAIU daqui na F67B (16/11/2026): era a exceção que
    --     ignorava o nome ("papel_na_empresa(empresa_legada()) is not null"); agora decide
    --     pelo JOIN com termos_gerados e está em k_escopo_ok — e a 4b recusa a legada no corpo.
  ];

  -- -----------------------------------------------------------------------
  -- k_primitivas_por_empresa — F67 (13/11/2026). A BASE do fecho da asserção 4: as funções
  -- que respondem pelo cargo NUMA EMPRESA (0185). Conferidas por NOME INTEIRO na chamada
  -- (`\m<nome>\s*\(`), nunca por prefixo: `e_admin_na_qualquer(` não casa `e_admin_na`. O
  -- cargo SEM empresa (`papel_atual()`, `e_admin()`, `e_dev()`, `pode_escrever()`) NÃO
  -- está aqui — era só piso de policy desde a F67 e caiu na F72B (0258).
  -- -----------------------------------------------------------------------
  k_primitivas_por_empresa text[] := array[
    'papel_na_empresa', 'e_admin_na', 'e_dev_na', 'pode_escrever_na', 'pode_escrever_unidade'
  ];
begin
  -- ---------------------------------------------------------------
  -- 1a — TODA candidata do universo derivado está classificada (catálogo → lista).
  --
  -- O universo: `security definer` em `public`, alcançável por `authenticated`, com
  -- algum parâmetro `uuid`/`uuid[]`/`smallint`/`text` — os quatro tipos que carregam
  -- identidade do lado de fora nesta base de código. O cast `::oid[]` é OBRIGATÓRIO:
  -- `proargtypes` é `oidvector`, não `anyarray`, e `unnest()` exige `anyarray`.
  -- ---------------------------------------------------------------
  select count(*) into v_univ
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f' and p.prosecdef
     and has_function_privilege('authenticated', p.oid, 'execute')
     and exists (
       select 1 from unnest(p.proargtypes::oid[]) as argoid
        where argoid in ('uuid'::regtype::oid, 'uuid[]'::regtype::oid,
                          'smallint'::regtype::oid, 'text'::regtype::oid)
     );

  select count(*), coalesce(string_agg(distinct p.proname, ', ' order by p.proname), '')
    into v_cnt, v_lista
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f' and p.prosecdef
     and has_function_privilege('authenticated', p.oid, 'execute')
     and exists (
       select 1 from unnest(p.proargtypes::oid[]) as argoid
        where argoid in ('uuid'::regtype::oid, 'uuid[]'::regtype::oid,
                          'smallint'::regtype::oid, 'text'::regtype::oid)
     )
     and not (p.proname = any (k_escopo_ok || k_escopo_excecao));
  if pg_temp.assert_zero_de(
       '1a toda security definer que recebe id do cliente e é alcançável por authenticated está classificada' ||
       case when v_cnt > 0 then ' — não classificada(s): ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 1b — o outro sentido: todo nome classificado ainda EXISTE, ainda é `security
  -- definer`, ainda é alcançável por `authenticated`, e ainda recebe id do cliente
  -- (lista → catálogo). Sem ele, a lista acumularia fantasmas: um `revoke` futuro que
  -- fechasse uma função hoje aberta a tornaria invisível para a 1a (ela sai do universo),
  -- e ficaria classificada para sempre num universo que ela já não integra.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(nome, ', ' order by nome), '')
    into v_cnt, v_lista
    from unnest(k_escopo_ok || k_escopo_excecao) as nome
   where not exists (
     select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prokind = 'f' and p.prosecdef
        and p.proname = nome
        and has_function_privilege('authenticated', p.oid, 'execute')
        and exists (
          select 1 from unnest(p.proargtypes::oid[]) as argoid
           where argoid in ('uuid'::regtype::oid, 'uuid[]'::regtype::oid,
                             'smallint'::regtype::oid, 'text'::regtype::oid)
        )
   );
  if pg_temp.assert_zero_de(
       '1b todo nome classificado ainda é security definer, alcançável por authenticated e recebe id do cliente' ||
       case when v_cnt > 0 then ' — fantasma(s)/obsoleto(s): ' || v_lista else '' end,
       v_cnt, array_length(k_escopo_ok || k_escopo_excecao, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 1c — nenhum nome está nas DUAS listas ao mesmo tempo. Sem esta guarda, um nome
  -- duplicado mascararia a intenção real (é "ok" ou é "exceção"?) sem que a 1a/1b
  -- acusassem nada — as duas passam sobre `k_escopo_ok || k_escopo_excecao` juntos.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(nome, ', ' order by nome), '')
    into v_cnt, v_lista
    from unnest(k_escopo_ok) as nome
   where nome = any (k_escopo_excecao);
  if pg_temp.assert_zero_de(
       '1c nenhum nome está em k_escopo_ok e k_escopo_excecao ao mesmo tempo' ||
       case when v_cnt > 0 then ' — duplicado(s): ' || v_lista else '' end,
       v_cnt, array_length(k_escopo_ok, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 2 — toda exceção de k_escopo_excecao tem MOTIVO escrito (prosa de verdade, >40
  -- caracteres) E a MIGRATION que a criou (4 dígitos), na MESMA posição do array — os
  -- três paralelos (`k_escopo_excecao`/`_migracao`/`_motivo`) têm de ter o MESMO
  -- comprimento, e cada entrada precisa das duas coisas. Confere DADO, não comentário:
  -- SQL não lê o próprio `.sql`, então um `k_escopo_excecao_motivo[i] := ''` esquecido
  -- não escaparia por trás de um comentário bonito no código-fonte.
  -- ---------------------------------------------------------------
  v_bad := 0;
  if array_length(k_escopo_excecao, 1) is distinct from array_length(k_escopo_excecao_migracao, 1)
     or array_length(k_escopo_excecao, 1) is distinct from array_length(k_escopo_excecao_motivo, 1)
  then
    v_bad := array_length(k_escopo_excecao, 1);
  else
    for v_i in 1..array_length(k_escopo_excecao, 1) loop
      if coalesce(length(btrim(k_escopo_excecao_motivo[v_i])), 0) <= 40
         or coalesce(k_escopo_excecao_migracao[v_i], '') !~ '^\d{4}$'
      then
        v_bad := v_bad + 1;
      end if;
    end loop;
  end if;
  if pg_temp.assert_zero_de(
       '2 toda exceção tem motivo escrito (>40 caracteres) e a migration (4 dígitos) na mesma posição',
       v_bad, array_length(k_escopo_excecao, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 3 — REPROVA POR FUNÇÃO NOMEADA, NUNCA POR PREFIXO.
  --
  -- As CINCO RPCs de gestão de conta citam `exigir_gestao_de` no corpo — um critério que
  -- procurasse a SUBSTRING `exigir_` no corpo (em vez de conferir, por NOME, que a
  -- função chama uma das seis primitivas de escopo) as marcaria "ok" por coincidência de
  -- prefixo, sem checar se a chamada é para uma primitiva REAL. A prova de que essa
  -- substituição estaria ERRADA: `pode_escrever_termo` TAMBÉM está em `k_escopo_ok`
  -- (defende-se por `e_admin_na()`/`pode_escrever_filial()`), mas seu corpo NÃO contém
  -- `exigir_` em lugar nenhum — um critério de prefixo a reprovaria por engano (falso
  -- negativo). É por isso que a classificação aqui é NOMINAL, nunca um `like`/`~` sobre
  -- o corpo ou o nome da função.
  -- ---------------------------------------------------------------
  select bool_and(p.prosrc ~ 'exigir_') into v_bool
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
     and p.proname = any (array[
       'apagar_usuario', 'definir_papel_usuario', 'definir_status_usuario',
       'definir_vinculos_usuario', 'encerrar_sessoes_usuario'
     ]);

  select (p.prosrc !~ 'exigir_') into v_bool2
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f' and p.proname = 'pode_escrever_termo';

  if v_bool is true and v_bool2 is true and 'pode_escrever_termo' = any (k_escopo_ok) then
    v_ok := v_ok + 1;
    raise notice '✓ 3 classificação por FUNÇÃO NOMEADA — as 5 RPCs de conta citam algo com prefixo "exigir_" (passariam "ok" por um critério de prefixo), mas pode_escrever_termo, também em k_escopo_ok, não cita nada com esse prefixo: um critério de prefixo a reprovaria por engano';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ 3 a prova do prefixo mudou de forma inesperada (RPCs citam exigir_=%, pode_escrever_termo NÃO cita exigir_=%) — releia o corpo das cinco RPCs de conta e de pode_escrever_termo antes de mexer nesta asserção', v_bool, v_bool2;
  end if;

  -- ---------------------------------------------------------------
  -- 4 — F67 (13/11/2026): toda função de `k_escopo_ok` confere a empresa por uma primitiva
  -- POR EMPRESA — chama uma de `k_primitivas_por_empresa` no CORPO (o código, sem
  -- comentário nem texto: `pg_temp.sql_so_codigo`), por NOME INTEIRO, ou DELEGA, também
  -- por nome inteiro, a uma função que, transitivamente, chama (o fecho calculado no
  -- catálogo, por recursão). Até a F67 a classificação era só nominal: `k_escopo_ok` dizia
  -- "se defende sozinha" sem que nada conferisse o corpo — e as seis primitivas de então
  -- (`e_admin`, `e_dev`, `pode_escrever_filial`…) não eram por empresa. O cargo sem empresa
  -- não conta: ele não está na base do fecho.
  --
  -- ⚠ É POR NOME de função (o catálogo do CI termina contraído: uma assinatura por nome).
  -- Nos bancos vivos, entre a expansão e a contração, a antiga e a nova dividem o nome — a
  -- trava se lê no CI.
  -- ---------------------------------------------------------------
  with recursive fn as (
    select p.proname::text collate "default" as nome, pg_temp.sql_so_codigo(p.prosrc) as codigo
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
  ),
  ok(nome) as (
    select unnest(k_primitivas_por_empresa)
    union
    select f.nome from fn f join ok o on f.codigo ~ ('\m' || o.nome || '\s*\(')
  )
  select count(*), coalesce(string_agg(e.nome, ', ' order by e.nome), '')
    into v_cnt, v_lista
    from unnest(k_escopo_ok) as e(nome)
   where not exists (select 1 from ok where ok.nome = e.nome);
  if pg_temp.assert_zero_de(
       '4 toda função de k_escopo_ok confere a empresa por uma primitiva POR EMPRESA (no corpo, ou por delegação, por nome inteiro)' ||
       case when v_cnt > 0 then ' — sem primitiva por empresa: ' || v_lista else '' end,
       v_cnt, array_length(k_escopo_ok, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 4b — F67B (16/11/2026): nenhuma função de `k_escopo_ok` cita `empresa_legada()` no CÓDIGO.
  -- A 4 aceita "chama uma primitiva por empresa" — e `papel_na_empresa(empresa_legada())` CHAMA
  -- uma. Era exatamente a forma da exceção que a F67B fecha (a leitura do .docx pela legada, que
  -- ignorava o nome) e do degenerado de `pode_escrever_termo` (pela legada, não pela empresa da
  -- linha): a empresa vinha da WAP, não do objeto. A 4b fecha esse buraco da 4: a empresa que a
  -- primitiva recebe tem de vir do ALVO (o parâmetro, a filial, a linha), nunca da legada.
  -- Por nome (todas as sobrecargas do nome): é a mesma régua do CI contraído.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(p.oid::regprocedure::text, ', ' order by p.oid::regprocedure::text), '')
    into v_cnt, v_lista
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
     and p.proname = any (k_escopo_ok)
     and pg_temp.sql_so_codigo(p.prosrc) ~ '\mempresa_legada\s*\(';
  if pg_temp.assert_zero_de(
       '4b nenhuma função de k_escopo_ok cita empresa_legada() no código — a empresa vem do alvo, nunca da legada' ||
       case when v_cnt > 0 then ' — citam: ' || v_lista else '' end,
       v_cnt, (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                where n.nspname = 'public' and p.prokind = 'f' and p.proname = any (k_escopo_ok))) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 4c — F69B (dezembro/2026): A CATRACA DA EMPRESA LEGADA NO CATÁLOGO. Nenhuma função de `public` (prokind 'f'), fora da
  -- própria `empresa_legada`, CHAMA `empresa_legada()` no CÓDIGO (comentário e literal fora, `sql_so_codigo`) — a lista
  -- permanente de quem chama é `k_chamam_empresa_legada`, VAZIA. A 4b só olhava as de `k_escopo_ok`; esta olha o catálogo
  -- inteiro, e é ela que impede a WAP de voltar a ser a empresa-padrão de uma regra (era o que a plataforma, dentro de
  -- `membros`, exigia: oito funções liam a legada para decidir quem era dev). A 4d é a metade do LITERAL: o uuid da WAP
  -- (00000000-0000-4000-a000-000000000001) só aparece nas duas de `k_literal_da_wap` — copiá-lo no corpo de outra função
  -- seria chamar a legada por outro nome.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(p.oid::regprocedure::text, ', ' order by p.oid::regprocedure::text), '')
    into v_cnt, v_chamam
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
     and p.proname <> 'empresa_legada'
     and not (p.proname = any (k_chamam_empresa_legada))
     and pg_temp.sql_so_codigo(p.prosrc) ~ '\mempresa_legada\s*\(';
  if pg_temp.assert_zero_de(
       '4c nenhuma função de public chama empresa_legada() no código — a lista permanente de quem chama é vazia' ||
       case when v_cnt > 0 then ' — chamam: ' || v_chamam else '' end,
       v_cnt, (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                where n.nspname = 'public' and p.prokind = 'f' and p.proname <> 'empresa_legada')) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  select coalesce(string_agg(distinct p.proname::text, ',' order by p.proname::text), '')
    into v_chamam
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
     and p.prosrc like '%00000000-0000-4000-a000-000000000001%';
  v_cnt := case when v_chamam = (select string_agg(x, ',' order by x) from unnest(k_literal_da_wap) as x) then 0 else 1 end;
  if pg_temp.assert_zero_de(
       '4d o literal do uuid da WAP só aparece nas duas funções nominais (empresa_legada e empresas_com_modelo_de_termo)' ||
       case when v_cnt > 0 then ' — aparece em: ' || v_chamam else '' end,
       v_cnt, 1) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- SABOTAGEM F69B — a 4c e a 4d SABEM acusar. Duas `public` fictícias nascem neste begin/rollback: uma que CHAMA
  -- `empresa_legada()` no código e uma que só carrega o LITERAL do uuid da WAP. A MESMA consulta da 4c e da 4d tem de
  -- acusar a primeira e a segunda, respectivamente (e a 4c não acusa a que só tem o literal, nem a 4d a que só chama).
  -- ---------------------------------------------------------------
  execute
    'create function public._f69b_sabotagem_chama_legada() ' ||
    'returns uuid language sql stable security definer set search_path = public ' ||
    'as $sabo_f69b1$ select public.empresa_legada() $sabo_f69b1$';
  execute
    'create function public._f69b_sabotagem_literal_da_wap() ' ||
    'returns uuid language sql immutable set search_path = public ' ||
    'as $sabo_f69b2$ select ''00000000-0000-4000-a000-000000000001''::uuid $sabo_f69b2$';
  select count(*), coalesce(string_agg(p.proname::text, ', ' order by p.proname::text), '')
    into v_cnt, v_chamam
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
     and p.proname <> 'empresa_legada'
     and not (p.proname = any (k_chamam_empresa_legada))
     and pg_temp.sql_so_codigo(p.prosrc) ~ '\mempresa_legada\s*\(';
  select count(*) into v_bad
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f'
     and p.prosrc like '%00000000-0000-4000-a000-000000000001%'
     and not (p.proname = any (k_literal_da_wap));
  if v_cnt = 1 and v_chamam = '_f69b_sabotagem_chama_legada' and v_bad = 1 then
    v_ok := v_ok + 1;
    raise notice '✓ sabotagem F69B a 4c ACUSA a função que chama empresa_legada() e a 4d a que carrega o literal da WAP (%)', v_chamam;
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ sabotagem F69B a catraca da legada não acusou as duas fictícias (4c=%, acusadas: %; 4d=%) — a WAP poderia voltar a ser a empresa-padrão', v_cnt, v_chamam, v_bad;
  end if;

  -- ---------------------------------------------------------------
  -- SABOTAGEM C1 e C2 — a asserção 4 SABE reprovar (F67). Duas `security definer`
  -- fictícias, alcançáveis e com `uuid`, CLASSIFICADAS como "ok" numa cópia local da lista
  -- (o erro que a asserção existe para pegar: classificar sem conferir o corpo):
  --   C1 chama SÓ uma guarda que não é por empresa (`e_plataforma()` — o cargo sem empresa, `e_admin()`, caiu na F72B);
  --   C2 chama uma função cujo nome só COMEÇA como uma primitiva (`e_admin_na_falso(`).
  -- A MESMA consulta da 4, aplicada à cópia, tem de acusar as DUAS. Nascem e morrem neste
  -- begin/rollback.
  -- ---------------------------------------------------------------
  execute
    'create function public._f67_sabotagem_so_piso(p_alvo uuid) ' ||
    'returns boolean language sql stable security definer set search_path = public ' ||
    'as $sabo_c1$ select public.e_plataforma() $sabo_c1$';
  execute
    'create function public.e_admin_na_falso(p_empresa uuid) ' ||
    'returns boolean language sql stable security definer set search_path = public ' ||
    'as $sabo_c2a$ select true $sabo_c2a$';
  execute
    'create function public._f67_sabotagem_prefixo(p_alvo uuid) ' ||
    'returns boolean language sql stable security definer set search_path = public ' ||
    'as $sabo_c2$ select public.e_admin_na_falso(p_alvo) $sabo_c2$';
  execute 'grant execute on function public._f67_sabotagem_so_piso(uuid) to authenticated';
  execute 'grant execute on function public._f67_sabotagem_prefixo(uuid) to authenticated';

  with recursive fn as (
    select p.proname::text collate "default" as nome, pg_temp.sql_so_codigo(p.prosrc) as codigo
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
  ),
  ok(nome) as (
    select unnest(k_primitivas_por_empresa)
    union
    select f.nome from fn f join ok o on f.codigo ~ ('\m' || o.nome || '\s*\(')
  )
  select count(*), coalesce(string_agg(e.nome, ', ' order by e.nome), '')
    into v_cnt, v_lista
    from unnest(k_escopo_ok || array['_f67_sabotagem_so_piso', '_f67_sabotagem_prefixo']) as e(nome)
   where not exists (select 1 from ok where ok.nome = e.nome);
  if v_cnt = 2 and v_lista = '_f67_sabotagem_prefixo, _f67_sabotagem_so_piso' then
    v_ok := v_ok + 1;
    raise notice '✓ sabotagem C1 e C2 a asserção 4 ACUSA a função que só chama o cargo sem empresa e a que chama um nome que só COMEÇA como uma primitiva (%)', v_lista;
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ sabotagem C1 e C2 a asserção 4 não acusou as duas fictícias (contagem=%, acusadas: %) — a trava aceita piso ou prefixo', v_cnt, v_lista;
  end if;

  -- ---------------------------------------------------------------
  -- SABOTAGEM — a prova de que a varredura SABE reprovar (o equivalente, aqui, do
  -- "nasceu vermelha").
  --
  -- A asserção 1a nasce VERDE por natureza: é varredura de catálogo, e catálogo limpo não
  -- acusa nada — o mesmo defeito que fez a F47 medir 58 asserções tautológicas neste
  -- acervo. Sem uma prova de que ela SABE acusar, um bug que fizesse o filtro devolver
  -- sempre "universo vazio" ou "tudo classificado" passaria despercebido para sempre.
  --
  -- Aqui nasce uma SECURITY DEFINER FICTÍCIA: recebe `uuid` (o parâmetro clássico de
  -- "id do cliente"), é SECURITY DEFINER, ganha EXECUTE de `authenticated` — e não cita
  -- absolutamente NENHUMA guarda por dentro (o corpo é `select true`, sem checar cargo,
  -- filial nem nada). Ela é criada via `EXECUTE` (dynamic SQL) porque `CREATE FUNCTION`
  -- e `GRANT` não são statements de PL/pgSQL puro, e ela nasce e morre dentro do
  -- `begin; … rollback;` deste arquivo — nada sobra no banco depois do `rollback;` do
  -- fim. A MESMA consulta da asserção 1a, reaplicada só a ela, tem de encontrá-la: no
  -- universo (security definer, alcançável, recebe uuid) e FORA das duas listas.
  -- ---------------------------------------------------------------
  execute
    'create function public._f52_sabotagem_definer_sem_tenant(p_alvo uuid) ' ||
    'returns boolean language sql stable security definer set search_path = public ' ||
    'as $sabo_corpo$ select true $sabo_corpo$';
  execute
    'grant execute on function public._f52_sabotagem_definer_sem_tenant(uuid) to authenticated';

  select count(*) into v_cnt
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind = 'f' and p.prosecdef
     and p.proname = '_f52_sabotagem_definer_sem_tenant'
     and has_function_privilege('authenticated', p.oid, 'execute')
     and exists (
       select 1 from unnest(p.proargtypes::oid[]) as argoid
        where argoid in ('uuid'::regtype::oid, 'uuid[]'::regtype::oid,
                          'smallint'::regtype::oid, 'text'::regtype::oid)
     )
     and not (p.proname = any (k_escopo_ok || k_escopo_excecao));

  if v_cnt = 1 then
    v_ok := v_ok + 1;
    raise notice '✓ sabotagem a varredura ACUSA _f52_sabotagem_definer_sem_tenant — security definer NOVA, recebe uuid, alcançável por authenticated, sem guarda nenhuma por dentro, e fora das duas listas. O gate SABE reprovar; a função nasce e morre neste begin/rollback, nada sobra no banco';
  else
    v_falhas := v_falhas + 1;
    raise warning '✗ sabotagem a varredura NÃO acusou a função fictícia (contagem=%, esperado 1) — o gate está cego: uma security definer nova sem guarda passaria em silêncio', v_cnt;
  end if;

  raise notice 'FIM definer_sem_tenant: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end
$$;

rollback;
