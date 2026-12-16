-- =============================================================
-- Roteiro de teste: A SUPERFÍCIE DECLARATIVA DE LEITURA (F48, 07/09/2026)
-- =============================================================
-- POR QUE AS TRÊS SUPERFÍCIES MORAM JUNTAS
--
-- Um dado sai deste sistema por quatro portas. Três delas são DECLARATIVAS — não se
-- lê o comportamento, lê-se o catálogo do Postgres e pronto:
--
--   · as policies de `public`          (`pg_policies`)
--   · as policies de `storage.objects` (`pg_policies`, outro schema)
--   · a publication do Realtime        (`pg_publication_tables`)
--
-- A quarta — as funções `security definer` — é DECLARATIVA também, mas o vocabulário
-- dela é outro (`pg_proc`, ACLs, `proconfig`) e o cabeçalho que ela precisa é longo;
-- por isso mora em `catalogo_secdef.sql`. Separar as TRÊS acima em três arquivos
-- multiplicaria este cabeçalho por três sem multiplicar cobertura nenhuma: elas leem
-- a MESMA visão de catálogo, com o mesmo método e o mesmo risco.
--
-- Até esta fase, NENHUMA das três era enumerada. Uma policy nova podia nascer
-- `using (true)`, uma policy de Storage podia decidir só por `bucket_id`, uma tabela
-- podia entrar na publication do Realtime — e nada no repositório se mexia. Na virada
-- multiempresa cada uma dessas três vira caminho de vazamento entre inquilinos, e o
-- momento de enumerá-las é ANTES de existir o segundo.
--
-- ESTA FASE SÓ ENUMERA. Nenhuma policy foi corrigida aqui; desvio encontrado vira
-- ACHADO no relatório, com severidade, e a decisão de corrigir é de fase própria.
--
-- SÓ LEITURA de catálogo — não grava nada, por isso dispensa `begin/rollback`, igual
-- a `seguranca_catalogo.sql`. Mesmo padrão de saída:
--   NOTICE  '✓ ...'  quando a invariante bate
--   WARNING '✗ ...'  quando NÃO bate (o runner falha em qualquer `WARNING: ✗`)
--
-- RELAÇÃO COM `seguranca_catalogo.sql` — NÃO DUPLICAR (F48, Decisão 2)
-- As varreduras schema-wide de RLS ligada (asserção 2 de lá) e de `security_invoker`
-- nas views (asserção 3) continuam MORANDO LÁ, e este arquivo não as repete. Três
-- mutações ativas do injetor miram aqueles dois rótulos, o motivo escrito da remoção
-- da isenção por prefixo (F47) vive no cabeçalho daquela asserção, e o
-- `RELATORIO-F47.md` §6.6 a cita nominalmente. Duas fontes para o mesmo fato é como
-- um gate morre: a que envelhecer primeiro vira a mentira.
--
-- F59 (16/09/2026) — O BLOCO 4: A DOUTRINA DO PREDICADO
-- Este arquivo deixa de só enumerar e passa a julgar a FORMA do predicado de toda
-- policy de `public` e `storage.objects` (emenda F59 da MATRIZ-REGRAS, R-ACC-63 em
-- diante): a função que recebe dado da linha, a função solta fora de `(select …)`, o
-- sub-select que lê tabela ou olha a linha, e o `array (select …)` sobre função que não
-- devolve conjunto. As exceções moram AQUI (`k_excecoes_predicado`), e a trava de mesa
-- `src/lib/validators/policies-initplan.test.ts` as lê deste texto — uma fonte só.
-- ⚠ Continua SÓ LEITURA: o laço da árvore não cria função nem `pg_temp` novo.
-- =============================================================

do $$
declare
  v_ok     int := 0;   -- F45: quantas asserções passaram
  v_falhas int := 0;   -- F45: quantas falharam (a linha FIM soma as duas)
  v_cnt    bigint;
  v_univ   bigint;
  v_lista  text;

  -- =======================================================================
  -- A TABELA-VERDADE: NEGÓCIO × INFRA (F48, Decisão 1)
  --
  -- O CRITÉRIO, escrito antes da lista:
  --   NEGÓCIO — o conteúdo pertence ao ACERVO ou à OPERAÇÃO de UMA empresa e, na
  --             virada multiempresa, vai precisar da chave de recorte.
  --   INFRA   — o conteúdo é do MECANISMO do sistema (identidade da conta, marcador
  --             de ambiente, backup congelado de uma fase) e não se recorta por
  --             empresa, ou se recortará por outro caminho (`membros`), em fase própria.
  --
  -- ⚠ A classificação é uma TABELA-VERDADE, não um filtro esperto. Tabela nova não
  -- classificada REPROVA (asserção 1a) — é isso que faz este arquivo ser um CATÁLOGO
  -- derivado, e não uma lista que envelhece. E a asserção 3 garante que "infra" NÃO
  -- vira isenção: infra sem policy de SELECT também tem de estar declarada nominalmente.
  -- =======================================================================
  --
  -- ⚠ POR QUE ESTE CRITÉRIO, E NÃO "APARECE NUMA TELA DE OPERAÇÃO". O critério da tela
  -- é tentador e classifica `eventos_admin` e `import_logs` como infra — e o próprio
  -- plano diz, por escrito, que isso é o erro: ao descrever a varredura de recorte que
  -- a F63/F65 vai pôr em `isolamento_tenant.sql`, ele exige iterar "sobre o CATÁLOGO,
  -- nunca sobre lista de 20 nomes — `eventos_admin` é exatamente a tabela que uma lista
  -- à mão esqueceria" (PLANO-MULTIEMPRESA.md, §6 → F62). Uma trilha de auditoria das
  -- ações sobre o acervo da empresa A é dado da empresa A. NEGÓCIO.
  --
  -- F56 · Frente D acrescenta as QUATRO tabelas do vocabulário do import
  -- (`unidades_apelidos`, `import_termos_categoria`, `import_termos_estado`,
  -- `import_prefixos_patrimonio`): o critério é o mesmo — o De→Para de UMA empresa
  -- (os apelidos de UNIDADE em particular) é dado dessa empresa, e a F64 vai
  -- precisar da chave de recorte nelas como em qualquer outro catálogo administrado.
  k_negocio text[] := array[
    'anotacoes', 'ativos', 'colaboradores', 'eventos_admin', 'filiais',
    'import_logs', 'import_prefixos_patrimonio', 'import_termos_categoria',
    'import_termos_estado', 'itens', 'kits_modelos', 'lancamentos_item',
    'motivos', 'movimentacoes', 'pendencias_item', 'relatorios_gerados',
    'senhas_acesso', 'termos_gerados', 'tipos_item', 'unidades_apelidos'
  ];

  -- F63 (23/09/2026) — O LOTE 1 DA CHAVE DE RECORTE: as oito tabelas do ACERVO que a F63 põe
  -- `empresa_id` (0160, 0161). É a FONTE ÚNICA da lista das oito (decisão 6 do PLAN-F63): o
  -- bloco 5 abaixo a confere contra `k_negocio` (15a) e contra o catálogo (15b), e a trava de mesa
  -- `src/lib/validators/empresa-acervo-sem-leitura.test.ts` a LÊ daqui — nunca uma cópia. As 11
  -- tabelas de `k_negocio` que ficam sem a coluna são a F64 (as sete da ficha e as quatro do
  -- vocabulário do import, fato 18); `filiais` já a tem desde a F62 (0155).
  k_lote1 text[] := array[
    'anotacoes', 'ativos', 'colaboradores', 'itens', 'lancamentos_item', 'movimentacoes',
    'pendencias_item', 'termos_gerados'
  ];

  -- F64 (23/09/2026) — O LOTE 2 DA CHAVE DE RECORTE: as ONZE tabelas de negócio que ainda não
  -- tinham `empresa_id` depois da F63, e que a F64 põe (0162 o vocabulário, 0163 os registros). É a
  -- FONTE ÚNICA da lista das onze (decisão 6 do PLAN-F64): o bloco 5 a confere contra `k_negocio`
  -- (15d) e contra o catálogo (15e), e a trava de mesa `empresa-acervo-sem-leitura.test.ts` a LÊ
  -- daqui (describe 13 de `catalogos-seguranca.test.ts` amarra). Com ela, `k_lote1 ∪ k_lote2 ∪
  -- {filiais}` é `k_negocio` inteiro — `filiais` a ganhou na F62 (0155). As que NÃO recebem a chave
  -- são as de `k_infra`, cada uma com o motivo escrito lá (`ambiente` entre elas).
  k_lote2 text[] := array[
    'eventos_admin', 'import_logs', 'import_prefixos_patrimonio', 'import_termos_categoria',
    'import_termos_estado', 'kits_modelos', 'motivos', 'relatorios_gerados', 'senhas_acesso',
    'tipos_item', 'unidades_apelidos'
  ];

  -- F64 (23/09/2026) — AS EXCEÇÕES NOMINAIS DE "NINGUÉM LÊ `empresa_id` ANTES DA F66" (decisão 7 do
  -- PLAN-F64). A ficha F64 manda conferir que o motivo do payload do kit existe NA EMPRESA DO KIT —
  -- e isso é LER `kits_modelos.empresa_id` e `motivos.empresa_id` antes da F66. É leitura de
  -- INTEGRIDADE, não recorte: nenhuma das duas decide o que alguém VÊ. As duas, e só elas:
  --   · kit_motivo_da_empresa        (0164) — a função do gatilho `kits_modelos_motivo_da_empresa`:
  --                                    recusa o kit cujo motivo não existe na empresa dele;
  --   · checagens_integridade_nucleo (0164) — a 13ª peça, `kit_motivo_orfao`: conta o kit que já
  --                                    está órfão. (O núcleo também lê `membros.empresa_id`
  --                                    desde a F62 — `membros` não é de negócio.)
  -- É a FONTE ÚNICA da lista: o 15h abaixo a usa, a trava de mesa `empresa-acervo-sem-leitura.test.ts`
  -- a lê daqui (e lá a exceção vale só nos comandos que tocam `kits_modelos`/`motivos`), e o
  -- describe 13 amarra a cópia da auto-sabotagem de `empresa_no_vocabulario.sql` a ela.
  k_leitura_integridade text[] := array['checagens_integridade_nucleo', 'kit_motivo_da_empresa'];
  -- E as tabelas cuja coluna as duas exceções podem ler — e SÓ elas, e só no COMANDO que as toca
  -- (revisão adversarial da F64: a exceção valia pela função inteira no catálogo). Fonte única: o
  -- 15h a usa pelo predicado `pg_temp.leitura_de_empresa_do_lote` (`_asserts.sql`), e a trava de
  -- mesa `empresa-acervo-sem-leitura.test.ts` a LÊ daqui.
  k_tabelas_leitura_kit text[] := array['kits_modelos', 'motivos'];

  -- F65 (23/09/2026) — AS LEITURAS DE `empresa_id` DA INTEGRIDADE DO TENANT (decisão 12 do PLAN-F65): três funções que a
  -- F65 cria ou recria leem a coluna — integridade e identidade, não recorte; nenhuma decide o que alguém VÊ. Cada uma
  -- pode ler SÓ das tabelas da entrada (`função:tabela,tabela`), POR COMANDO, com a origem provada (o predicado único
  -- `pg_temp.leitura_de_empresa_do_lote`, pelo despachante `pg_temp.leitura_de_empresa`, `_asserts.sql`):
  --   · guarda_empresa              (0173) — a função dos 20 gatilhos BEFORE UPDATE OF empresa_id: compara new × old da
  --                                   linha do gatilho, e só isso (não toca tabela — imutabilidade_tenant.sql, I2); as
  --                                   tabelas são as 20 de `k_negocio` (onde ela é gatilho);
  --   · termo_da_empresa            (0173) — o gatilho de `termos_gerados`: todo id dos arrays é de `movimentacoes`/`ativos`
  --                                   da empresa do termo;
  --   · vocabulario_unidades_guarda (0173, recriada) — a diagonal nome × apelido, procurada só na empresa da linha.
  -- É a FONTE ÚNICA: o 15h e o 15k usam, `empresa-acervo-sem-leitura.test.ts` LÊ daqui, e o describe 14 de
  -- `catalogos-seguranca.test.ts` amarra as cópias dos roteiros (`empresa_no_acervo.sql`, `empresa_no_vocabulario.sql`).
  -- F66 (24/09/2026) — as DUAS funções de relatório que a 0179 recria com o join pelo PAR da FK composta (decisão 9 do
  -- PLAN-F66): `mo.empresa_id = m.empresa_id` é INTEGRIDADE DE JUNÇÃO — o motivo da movimentação é o da empresa DELA —,
  -- não recorte (quem recorta a leitura é a RLS, e as duas são `security invoker`). Cada uma lê a coluna SÓ de
  -- `movimentacoes` e `motivos`, no comando do relatório; `rel_resumo_filiais` cita `ativos` no MESMO comando (o join por
  -- id que dá a categoria), e por isso a tabela entra na lista dela — o predicado único exige toda tabela do lote citada
  -- no comando que lê a coluna (o `a.empresa_id` não é lido: a origem de cada `x.empresa_id` é provada por comando).
  -- v1.71.2 (19/10/2026) — mais uma, pelo MESMO motivo das duas rel_* (docs/PLAN-v1.71.1-v1.71.2.md, D4):
  --   · colaboradores_uso_efetivo (0180) — o uso efetivo de cada cadastro de colaborador: os registros da pessoa que
  --                                   continuam valendo NA EMPRESA DELA. Casa `colaboradores` com `movimentacoes`,
  --                                   `lancamentos_item` e `ativos` pelo `empresa_id` (para o vínculo pela chave do
  --                                   nome e para o detentor, que não têm FK) — integridade de JUNÇÃO, não recorte:
  --                                   ela é `security invoker` e quem recorta o que cada um vê é a RLS. É FUNÇÃO, e não
  --                                   view, porque a 7c de empresa_no_acervo.sql recusa view que leia a coluna (sem
  --                                   lista de exceção) — a exceção nominal, por comando, mora aqui.
  -- F67 (13/11/2026) — DOZE, de uma classe NOVA: o RECORTE DA `security definer` (docs/PLAN-F67.md, decisão 5). Uma
  -- `security definer` atravessa a RLS por construção, então a empresa de quem opera se confere NO CORPO — e as
  -- destrutivas da Zona, a prévia, o rótulo do "tudo", a mesa e a guarda dela leem `empresa_id` para recortar pela
  -- EMPRESA INFORMADA (`empresa_id = p_empresa`, a linha `x.empresa_id` da própria tabela) e GRAVAM a empresa alvo na
  -- trilha (`eventos_admin.empresa_id`, decisão 1 do Johnny de 13/11 — e, nas duas de forçar, a linha que inserem no
  -- acervo, decisão 18). Cada uma só com as tabelas DELA, a leitura provada por comando:
  --   · resetar_acervo / resetar_itens (0190) — o "tudo" é todas as filiais DESTA empresa, em todo comando do alcance;
  --   · previa_reset (0190)                   — o espelho exato das contagens dos dois resets;
  --   · rotulo_alcance_reset (0190)           — a quantidade da confirmação do "tudo" (count dos ativos / lançamentos);
  --   · apagar_ativo / apagar_item / apagar_movimentacao / forcar_estado_ativo / forcar_saldo_item (0190)
  --                                           — a linha (ou o item) é da empresa informada; a trilha com a empresa;
  --   · apagar_ativos_conflito_filiais (0191) — o grupo recalculado DENTRO da empresa; a trilha com a empresa;
  --   · exigir_ativos_da_empresa (0191)       — a guarda de pertencimento da mesa (era no-op da F52);
  --   · termo_exige_modelo_da_empresa (0192)  — o gatilho da trava do termo lê `new.empresa_id` (só `termos_gerados`).
  -- F67B (16/11/2026) — DUAS, a mesma classe da F67 (o recorte da `security definer`, docs/PLAN-F67B.md decisões 4 e 5):
  -- o arquivo `.docx` do bucket `termos` é decidido pela LINHA de `termos_gerados` que o referencia, na empresa DELA.
  --   · pode_ler_arquivo_termo (0198)      — lê `t.empresa_id` da linha para perguntar o cargo NAQUELA empresa;
  --   · pode_escrever_arquivo_termo (0197) — lê `t.empresa_id` da linha para decidir o degenerado pela empresa dela.
  -- Cada uma só de `termos_gerados`, no comando que acha a linha pelo `arquivo_path`.
  -- F68 (19/11/2026) — CINCO, a mesma classe da F67 (o recorte da `security definer` pela empresa — docs/PLAN-F68.md):
  --   · senha_acesso_criar / _conferir / _definir_status (0211) — a gestão das senhas POR EMPRESA: o teto, a repetida e a
  --                                           linha conferidos na empresa informada (`s.empresa_id = p_empresa`);
  --   · relatorio_publico_abrir (0212)      — as candidatas da porta: as ativas bcrypt da empresa DO SLUG;
  --   · relatorio_publico_dados (0212)      — os gerados, as filiais do filtro e o vocabulário da empresa DA SESSÃO
  --                                           (`= v_empresa`, a empresa que sai da sessão, por dentro).
  -- F68B (30/11/2026) — TRÊS, a mesma classe (o recorte pela empresa DA SESSÃO, que `dados` deriva e lhes passa como
  -- `p_empresa`): as auxiliares de leitura do relatório ao vivo pela porta (0213–0215), `security invoker` sem EXECUTE para
  -- ninguém. Cada uma filtra TODA tabela que lê por `x.empresa_id = p_empresa` (inclusive as linhas pedidas por id — a
  -- diagonal por linha) e junta os embeds do operador pelo PAR da FK composta:
  --   · relatorio_publico_ler_ativos (0213)        — ativos e anotações;
  --   · relatorio_publico_ler_movimentacoes (0214) — movimentações, com o ativo, as filiais e o motivo da linha;
  --   · relatorio_publico_ler_itens (0215)         — itens e lançamentos, com a filial da linha.
  -- F69 (01/12/2026) — UMA, a mesma classe (o recorte da security definer pela empresa INFORMADA, docs/PLAN-F69.md): a
  -- guarda da gestão (e_admin_na) já conferiu a empresa, e a leitura da coluna recorta pela mesma empresa:
  --   · senhas_acesso_da_empresa (0219) — as senhas de acesso DA EMPRESA informada (s.empresa_id = p_empresa), sem o hash.
  -- (vincular_conta, 0220, também lê filiais.empresa_id = p_empresa, mas dentro de um not exists que o predicado do 15h não
  -- toma por leitura de lote — o 15k a reprovaria como exceção fantasma —; por isso fica fora desta lista.)
  -- F70B (08/12/2026) — UMA, a classe da v1.71.2 (integridade de JUNÇÃO, não recorte):
  --   · textos_de_colaboradores_por_empresa (0240) — os textos de colaborador das movimentações e lançamentos agrupados por
  --                                   (empresa da FILIAL, nome_chave), com o cadastro casado pela MESMA empresa
  --                                   (`c.empresa_id = g.emp`). É `security invoker` (quem recorta é a RLS) e é FUNÇÃO, não
  --                                   view, porque a 7c recusa view que leia a coluna — `v_colaboradores_textos` passa a
  --                                   ler dela, com as mesmas 7 colunas.
  -- F70C (09/12/2026) — DUAS, a classe da F69 (o recorte da security definer pela empresa INFORMADA): a escrita de domínio da
  -- plataforma (0244) lê empresa_dominios — infraestrutura, deny-all — pela empresa informada (o duplicado, o "último domínio"
  -- e a retirada); a trilha em eventos_admin só ESCREVE a coluna (não é lê-la). A leitura (dominios_da_empresa) não toca
  -- nenhuma das vinte e fica fora deste universo.
  --   · acrescentar_dominio_da_empresa (0244) — empresa_dominios;
  --   · retirar_dominio_da_empresa     (0244) — empresa_dominios.
  -- F73 (11/12/2026) — OITO, a classe da F69 (o recorte da security definer pela empresa INFORMADA, docs/PLAN-F73.md): a
  -- rede do piloto lê e escreve UMA empresa inteira, sempre pela empresa informada (p_empresa), depois da guarda dela
  -- (a plataforma, ou o service role atrás do servidor), e cada comando cita só as tabelas da lista:
  --   · hash_da_empresa, snapshot_da_empresa (0261) — as linhas da empresa de cada tabela do censo (o hash e o snapshot);
  --   · apagar_linhas_da_empresa, restaurar_empresa (0263) — apagam e reinserem as linhas da empresa;
  --   · remover_empresa (0263) — os caminhos dos .docx da empresa (termos_gerados) antes de apagar;
  --   · checagens_integridade_por_empresa (0265) — as treze checagens com a empresa de cada achado (integridade);
  --   · alvos_do_expurgo, expurgar_retidos (0264) — as linhas retidas da empresa nas três categorias com linha.
  k_leitura_tenant text[] := array[
    'guarda_empresa:anotacoes,ativos,colaboradores,eventos_admin,filiais,import_logs,import_prefixos_patrimonio,import_termos_categoria,import_termos_estado,itens,kits_modelos,lancamentos_item,motivos,movimentacoes,pendencias_item,relatorios_gerados,senhas_acesso,termos_gerados,tipos_item,unidades_apelidos',
    'termo_da_empresa:termos_gerados,movimentacoes,ativos',
    'vocabulario_unidades_guarda:filiais,unidades_apelidos',
    'rel_por_motivo_filiais:movimentacoes,motivos',
    'rel_resumo_filiais:movimentacoes,motivos,ativos',
    'colaboradores_uso_efetivo:colaboradores,movimentacoes,lancamentos_item,ativos',
    'resetar_acervo:ativos,movimentacoes,anotacoes,pendencias_item,termos_gerados,eventos_admin',
    'resetar_itens:lancamentos_item,eventos_admin',
    'previa_reset:ativos,movimentacoes,anotacoes,pendencias_item,termos_gerados,lancamentos_item',
    'rotulo_alcance_reset:ativos,lancamentos_item',
    'apagar_ativo:ativos,eventos_admin',
    'apagar_item:itens,eventos_admin',
    'apagar_movimentacao:movimentacoes,eventos_admin',
    'forcar_estado_ativo:ativos,movimentacoes,eventos_admin',
    'forcar_saldo_item:itens,lancamentos_item,eventos_admin',
    'apagar_ativos_conflito_filiais:ativos,eventos_admin',
    'exigir_ativos_da_empresa:ativos',
    'termo_exige_modelo_da_empresa:termos_gerados',
    'pode_ler_arquivo_termo:termos_gerados',
    'pode_escrever_arquivo_termo:termos_gerados',
    'senha_acesso_criar:senhas_acesso',
    'senha_acesso_conferir:senhas_acesso',
    'senha_acesso_definir_status:senhas_acesso',
    'relatorio_publico_abrir:senhas_acesso',
    'relatorio_publico_dados:relatorios_gerados,filiais,tipos_item',
    'relatorio_publico_ler_ativos:ativos,anotacoes',
    'relatorio_publico_ler_movimentacoes:movimentacoes,ativos,filiais,motivos',
    'relatorio_publico_ler_itens:itens,lancamentos_item,filiais',
    'senhas_acesso_da_empresa:senhas_acesso',
    'textos_de_colaboradores_por_empresa:movimentacoes,lancamentos_item,filiais,colaboradores',
    'acrescentar_dominio_da_empresa:empresa_dominios',
    'retirar_dominio_da_empresa:empresa_dominios',
    'hash_da_empresa:anotacoes,ativos,colaboradores,eventos_admin,filiais,import_logs,import_prefixos_patrimonio,import_termos_categoria,import_termos_estado,itens,kits_modelos,lancamentos_item,motivos,movimentacoes,pendencias_item,relatorios_gerados,senhas_acesso,termos_gerados,tipos_item,unidades_apelidos',
    'snapshot_da_empresa:anotacoes,ativos,colaboradores,eventos_admin,filiais,import_logs,import_prefixos_patrimonio,import_termos_categoria,import_termos_estado,itens,kits_modelos,lancamentos_item,motivos,movimentacoes,pendencias_item,relatorios_gerados,senhas_acesso,termos_gerados,tipos_item,unidades_apelidos',
    'apagar_linhas_da_empresa:anotacoes,ativos,colaboradores,eventos_admin,filiais,import_logs,import_prefixos_patrimonio,import_termos_categoria,import_termos_estado,itens,kits_modelos,lancamentos_item,motivos,movimentacoes,pendencias_item,relatorios_gerados,senhas_acesso,termos_gerados,tipos_item,unidades_apelidos',
    'restaurar_empresa:anotacoes,ativos,colaboradores,eventos_admin,filiais,import_logs,import_prefixos_patrimonio,import_termos_categoria,import_termos_estado,itens,kits_modelos,lancamentos_item,motivos,movimentacoes,pendencias_item,relatorios_gerados,senhas_acesso,termos_gerados,tipos_item,unidades_apelidos',
    'remover_empresa:termos_gerados',
    'checagens_integridade_por_empresa:ativos,filiais,termos_gerados,pendencias_item,movimentacoes,lancamentos_item,itens,kits_modelos,motivos,import_logs,eventos_admin',
    'alvos_do_expurgo:import_logs,eventos_admin,relatorios_gerados',
    'expurgar_retidos:import_logs,eventos_admin,relatorios_gerados'
  ];

  -- =======================================================================
  -- F66 (24/09/2026) — O RECORTE DE EMPRESA NAS POLICIES (bloco 6, asserções 16a–16g)
  --
  -- A TABELA-VERDADE classe → função (decisão 2 do PLAN-F66), a FONTE ÚNICA que a trava da forma lê. A classe de
  -- uma policy é a PRIMEIRA função desta lista (na ordem) que a árvore dela cita — o piso de cargo (`e_admin`,
  -- `pode_escrever_termo`, `pode_escrever`), a forma de pares (`unidades_de_escrita`) ou o próprio recorte da leitura
  -- (`empresas_do_membro`; até a F72, o piso `papel_atual`) —, e a função
  -- de conjunto depois dos dois-pontos é a que o termo `empresa_id = any (array (select public.<fn>()))` TEM de usar,
  -- em USING e em WITH CHECK, na conjunção de cima:
  --   · e_admin             → empresas_de_admin   (a leitura de cargo — auditoria, trilha do import — e a escrita de
  --                                                admin; inclusive "admin reabre", que tem os pares também);
  --   · pode_escrever_termo → empresas_de_escrita (as três de escrita de termos_gerados);
  --   · pode_escrever       → empresas_de_escrita (a escrita no nível de empresa);
  --   · unidades_de_escrita → empresas_de_escrita (a escrita por unidade: os pares decidem a filial, o termo dá o índice);
  --   · empresas_do_membro  → empresas_do_membro  (a LEITURA — todo membro ativo lê a empresa de que é membro).
  -- A ordem é a precedência: uma policy que cita `e_admin` e os pares é de admin. Policy de tabela com a coluna que não
  -- cita nenhuma destas REPROVA ("sem classe") — é decisão, não omissão.
  -- F72 (10/12/2026): a última entrada era `papel_atual:empresas_do_membro` — a classe da leitura era reconhecida pelo
  -- PISO. A F72 apagou o piso das 19 (0249–0253), e a classe da leitura passou a ser reconhecida pelo próprio recorte. Ela
  -- só vale para SELECT: uma policy de ESCRITA cuja única função seja `empresas_do_membro()` reprova na 16a (todo membro,
  -- inclusive o consulta, escreveria) — sem essa regra, a entrada nova afrouxaria a 16a para a escrita. E (revisão
  -- adversarial da F72) só numa policy de SELECT de uma tabela de `k_leitura_recorte`: o SELECT de uma tabela de CARGO
  -- (`k_leitura_por_cargo`, até a F72B `k_piso_cargo`) reduzido ao recorte também reprova na 16a — a auditoria não vira
  -- leitura de todo membro.
  -- F72B (10/12/2026): as entradas `e_admin:empresas_de_admin` e `pode_escrever:empresas_de_escrita` SAÍRAM. A 0254–0257
  -- tirou o piso de cargo das 24 policies que as citavam, e a 0258 derrubou as duas funções (a 16b reprovaria a entrada de
  -- uma função que não existe). A classe das 24 deixou de ser reconhecida pela árvore — que agora cita só o conjunto — e
  -- passou a vir da lista NOMINAL `k_cargo_por_conjunto` (abaixo), que a 16a lê ANTES desta tabela-verdade. Nenhuma
  -- entrada genérica `empresas_de_admin:…` entra aqui: uma policy fora da lista que cite só um conjunto continua "sem
  -- classe" e reprova — a classe de cargo é decisão por nome, nunca reconhecimento de texto.
  k_recorte_classe text[] := array[
    'pode_escrever_termo:empresas_de_escrita',
    'unidades_de_escrita:empresas_de_escrita', 'empresas_do_membro:empresas_do_membro'
  ];

  -- F72B (10/12/2026, decisão 5 do PLAN-F72B) — AS 24 QUE DECIDEM PELO CONJUNTO DO CARGO, por nome: a FONTE ÚNICA da
  -- 6a-quinquies (a forma exata de cada uma) e da classe delas na 16a. Formato `<esquema>.<tabela> / <policy>|<comando>|<conjunto>`
  -- — a chave é a mesma da 16a. Até a F72B as 24 tinham o piso `(select public.e_admin())` (20) ou
  -- `(select public.pode_escrever())` (4) em AND com o conjunto; o piso era redundante (o conjunto já implica o cargo —
  -- PLAN-F72B §3) e saiu, na ordem dos lotes 0254 (vocabulário I) · 0255 (vocabulário II) · 0256 (registros e vínculos) ·
  -- 0257 (cadastros e movimento). `pendencias_item admin reabre` tem também o par de `unidades_de_escrita()` e o `status`.
  k_cargo_por_conjunto text[] := array[
    'public.unidades_apelidos / admin insere apelido|INSERT|empresas_de_admin',
    'public.unidades_apelidos / admin apaga apelido|DELETE|empresas_de_admin',
    'public.tipos_item / admin insere tipo|INSERT|empresas_de_admin',
    'public.tipos_item / admin atualiza tipo|UPDATE|empresas_de_admin',
    'public.motivos / admin insere|INSERT|empresas_de_admin',
    'public.motivos / admin atualiza|UPDATE|empresas_de_admin',
    'public.motivos / admin apaga|DELETE|empresas_de_admin',
    'public.kits_modelos / admin insere|INSERT|empresas_de_admin',
    'public.kits_modelos / admin atualiza|UPDATE|empresas_de_admin',
    'public.kits_modelos / admin apaga|DELETE|empresas_de_admin',
    'public.filiais / admin insere|INSERT|empresas_de_admin',
    'public.filiais / admin atualiza|UPDATE|empresas_de_admin',
    'public.filiais / admin apaga|DELETE|empresas_de_admin',
    'public.relatorios_gerados / operador gera|INSERT|empresas_de_escrita',
    'public.import_logs / leitura operador|SELECT|empresas_de_admin',
    'public.import_logs / operador insere|INSERT|empresas_de_admin',
    'public.eventos_admin / admin le auditoria|SELECT|empresas_de_admin',
    'public.colaboradores / escrita cria colaborador|INSERT|empresas_de_escrita',
    'public.colaboradores / admin atualiza colaborador|UPDATE|empresas_de_admin',
    'public.itens / escrita cria item|INSERT|empresas_de_escrita',
    'public.itens / admin atualiza|UPDATE|empresas_de_admin',
    'public.itens / admin apaga|DELETE|empresas_de_admin',
    'public.anotacoes / operador anota|INSERT|empresas_de_escrita',
    'public.pendencias_item / pendencias_item admin reabre|UPDATE|empresas_de_admin'
  ];

  -- AS POLICIES DE ESCRITA POR UNIDADE (decisão 3 do PLAN-F66): as seis que chamavam `pode_escrever_filial(filial_id)`
  -- POR LINHA e passaram à forma de PARES — `(empresa_id, filial_id) in (select u.empresa_id, u.filial_id from
  -- public.unidades_de_escrita() u)`, em conjunção com o termo de empresa. `:N` é quantos pares cada árvore tem na
  -- conjunção de cima (em `movimentacoes / operador insere`, dois: a filial declarada e a filial REAL do ativo, lida do
  -- snapshot da própria linha). A 16c confere nos dois sentidos: cada entrada tem os pares em toda árvore, e toda
  -- policy com pares está aqui. Fonte única; a F67 (`pode_escrever_unidade` no corpo das RPCs) não mexe nela.
  -- ⚠ Nos comentários das entradas: nada de aspa simples (o leitor da mesa casa este trecho como texto).
  k_recorte_unidade text[] := array[
    'public.ativos / operador atualiza:1', -- 0176 · o operador só atualiza ativo das filiais dele
    'public.ativos / operador insere:1', -- 0176 · o operador só cadastra ativo nas filiais dele
    'public.lancamentos_item / operador lanca:1', -- 0176 · o lançamento de item só na filial em que se escreve
    'public.movimentacoes / operador insere:2', -- 0176 · a filial declarada e a filial real do ativo (o snapshot)
    'public.pendencias_item / pendencias_item admin reabre:1', -- 0176 · reabrir exige administrar a empresa e a filial
    'public.pendencias_item / pendencias_item operador resolve:1' -- 0176 · resolver só na filial em que se escreve
  ];

  -- AS EXCEÇÕES NOMINAIS DO RECORTE — as policies de `public` em tabela SEM `empresa_id`. Uma por policy, com o motivo e o
  -- destino na linha; a 16e confere nos dois sentidos (policy em tabela sem a coluna fora desta lista reprova; entrada
  -- sem policy viva, ou em tabela que ganhou a coluna, também). NÃO é a lista da doutrina (`k_excecoes_predicado`, a
  -- forma do predicado) nem a de leitura de função (`k_leitura_tenant`): fatos diferentes, fontes diferentes.
  -- ⚠ Nos comentários das entradas: nada de aspa simples.
  k_recorte_excecoes text[] := array[
    'public._bkp_relatorios_gerados_f6a / dev le backup f6a', -- 0128 · motivo: backup congelado de uma fase, sem a coluna, só o dev lê · destino: permanente
    'public.profiles / atualiza proprio perfil', -- 0059 · motivo: identidade da conta, a pessoa edita o próprio nome (id igual ao da sessão) · destino: permanente
    'public.profiles / leitura operador' -- 0070 · motivo: identidade da conta, sem empresa_id; desde a 0221 a leitura é pelos COLEGAS de empresa (perfis_de_colegas, via membership), nunca pela empresa legada · destino: permanente
  ];

  -- A GUARDA DO ANALISADOR DO RECORTE (16g): o que cada árvore SINTÉTICA tem de produzir, `caso:achado`. As que não
  -- produzem nada (o array sem `array (select …)`, a outra coluna, o sub-select com filtro) não aparecem — e qualquer
  -- achado delas reprova.
  -- (Revisão adversarial da F66: o segundo membro do par é conferido — a coluna filial_id da linha, ou a forma do
  -- snapshot; um literal ou outra coluna no lugar é `pares-mal`.)
  k_recorte_guarda_esperada text[] := array[
    'recorte-canonico:termo:empresas_do_membro', 'recorte-em-and:termo:empresas_do_membro', 'recorte-em-or:fora',
    'pares:pares', 'pares-em-or:pares-fora', 'pares-snapshot:pares-snapshot', 'pares-segundo-literal:pares-mal',
    'pares-segundo-outra-coluna:pares-mal'
  ];

  -- INFRA — cinco, cada uma com o motivo escrito. Nenhuma entra por categoria:
  --   · profiles          (0001) — identidade da CONTA, não do acervo. Na virada o
  --                                cargo migra para `membros.papel` (plano §5 → F62,
  --                                decisão 6): quem se recorta é o vínculo, não a pessoa.
  --   · operador_filiais  (0061) — vínculo de ESCRITA de uma conta; mesmo destino.
  --   (senha_tentativas (0025), o rate-limit por IP da porta antiga, SAIU na F68B — a 0217, a contração, depois da janela:
  --   a 5c de empresa_no_vocabulario.sql exige que ela NÃO exista, e esta lista, de mão dupla, reprova a volta dela.)
  --   · ambiente          (0090) — marcador de DEPLOY. O `comment on table` da 0090 diz
  --                                com todas as letras: "Não é configuração da aplicação:
  --                                nada no app lê esta tabela". Único consumidor:
  --                                `resetar_dados_ficticios()`.
  --   · _bkp_relatorios_gerados_f6a (0128) — backup CONGELADO de uma fase, adotado no
  --                                versionamento pela 0128, que a chama de "arquivo
  --                                morto de diagnóstico, não cadastro" (0128:97).
  -- F62 (22/09/2026) — as TRÊS da raiz do tenant, oito no total:
  --   · empresas          (0152) — a RAIZ do mecanismo: recorta-se pelo PRÓPRIO id (as
  --                                funções de conjunto devolvem ids de empresa), não por
  --                                uma chave `empresa_id` dentro dela.
  --   · membros           (0153) — o vínculo pessoa × empresa com o CARGO: é o que as
  --                                funções de conjunto LEEM para recortar o resto — o
  --                                destino que o motivo de `profiles` acima já anunciava.
  --   · plataforma_admins (0154) — quem opera a PLATAFORMA, acima das empresas: por
  --                                definição não pertence a empresa nenhuma.
  --   `operador_filiais` CONTINUA infra (fato 14 da ordem F62): ganhou `empresa_id` e
  --   `membro_id` (0156), mas é o vínculo de ESCRITA de uma membership — a chave de recorte
  --   dele é a membership, não a linha.
  -- F63 (23/09/2026) — nove no total:
  --   · backups_migration (0159) — o PAR DE BACKUP das migrations que alteram dado: o que ela
  --                                guarda é do MECANISMO de migração (a chave e o valor anterior
  --                                de uma célula), escrito pela migration e lido pelo rollback
  --                                dela; não se recorta por empresa.
  --   · sessoes_visualizador (0209) — F68: a sessão do visualizador por senha (o sha-256 do token, a empresa e a senha
  --                                — FK composta —, o vencimento); é do MECANISMO da porta pública, não do acervo.
  --   · porta_tentativas (0210)     — F68: o contador da porta pública (por empresa e por empresa+origem); substituiu
  --                                `senha_tentativas`, que a F68B derrubou (0217).
  -- F69 (01/12/2026) — onze no total:
  --   · empresa_dominios (0218)     — F69: os domínios de e-mail que cada EMPRESA aceita no login e no convite. É do MECANISMO
  --                                de identidade (o gatilho handle_new_user e as funções da F69, todas security definer, a leem
  --                                como dono), não do acervo: sem guarda_empresa (escrita só por migration ou SQL da
  --                                plataforma, nunca pela API) e sem policy (deny-all). A leitura do administrador pela tela é
  --                                a F70 — a policy nasce com ela.
  -- F73 (11/12/2026) — treze no total:
  --   · eventos_plataforma (0259)   — F73: a trilha da PLATAFORMA (empresa removida, restaurada, snapshot gerado, pedido, podado,
  --                                expurgo do sistema). É do MECANISMO, e de propósito SEM empresa_id: o registro sobrevive à
  --                                remoção da empresa que ele cita (empresa_ref, sem FK). Deny-all, sem grant: só as funções
  --                                da F73 (definer) a escrevem.
  --   · snapshots_empresa (0259)    — F73: o REGISTRO dos snapshots por empresa (caminho no bucket, hash, contagens). Do
  --                                MECANISMO de guarda, sem empresa_id pelo mesmo motivo (o snapshot antes de remover é o que
  --                                vale depois da remoção). Deny-all, sem grant.
  k_infra text[] := array[
    'profiles', 'operador_filiais', 'ambiente',
    '_bkp_relatorios_gerados_f6a', 'empresas', 'membros', 'plataforma_admins',
    'backups_migration', 'sessoes_visualizador', 'porta_tentativas', 'empresa_dominios',
    'eventos_plataforma', 'snapshots_empresa'
  ];

  -- =======================================================================
  -- AS EXCEÇÕES NOMINAIS DE "SEM POLICY DE SELECT" — deny-all POR AUSÊNCIA.
  --
  -- RLS ligada e ZERO policy não é esquecimento: é o idioma que este banco usa para
  -- "só o dono, e as `security definer` dele, enxergam". Cada uma tem o motivo escrito
  -- e a migration que a criou. NUNCA por categoria, por prefixo ou por "tabela
  -- sensível" — foi exatamente uma isenção por prefixo, sem motivo escrito, que a F47
  -- arrancou de `seguranca_catalogo.sql`.
  --
  --   · senhas_acesso     — a 0005 criou DUAS policies e a 0012 DROPOU as duas. A porta
  --                         pública por senha é servida pelo service role, fora da RLS;
  --                         deixar uma policy de SELECT para `authenticated` exporia o
  --                         hash a todo logado. É tabela de NEGÓCIO (a virada precisa
  --                         dela lá) E deny-all ao mesmo tempo — as duas coisas juntas
  --                         são o motivo de esta exceção existir.
  --   · ambiente          — a 0090 escreve, na própria migration: "Sem NENHUMA policy:
  --                         invisível para anon e authenticated. Só o dono (e as funções
  --                         `security definer` dele) enxerga — mesmo idioma de
  --                         `senhas_acesso`/`senha_tentativas`."
  --
  --   · empresas          — F62 (0152): nenhuma tela lê a raiz do tenant nesta fase (o
  --                         seletor de empresa é da F70); quem precisa lê como definer.
  --                         RLS ligada, sem policy, e a escrita de anon/authenticated
  --                         revogada na própria migration.
  --   · plataforma_admins — F62 (0154): só `e_plataforma()` (definer) a lê. Mesmo idioma
  --                         de `ambiente`.
  --   · backups_migration — F63 (0159): o par de backup de migração; quem escreve é a migration
  --                         e quem lê é o rollback dela, os dois como o dono. RLS ligada, zero
  --                         policy e revoke all dos três papéis da API — o molde de `ambiente`.
  --   · sessoes_visualizador — F68 (0209): a sessão da porta pública do relatório; só as duas portas (definer) a leem e a escrevem, e o token nunca chega a um client.
  --   · porta_tentativas — F68 (0210): o contador da porta pública; só relatorio_publico_abrir (definer) o lê e o escreve, antes de qualquer senha.
  --   · empresa_dominios — F69 (0218): os domínios aceitos por empresa; só o gatilho handle_new_user e as funções da F69 (definer) a leem, como dono; a leitura do administrador é da F70, com a tela.
  --   · eventos_plataforma — F73 (0259): a trilha da plataforma da rede do piloto; só as funções da F73 (definer) a escrevem, e nenhuma tela a lê nesta fase.
  --   · snapshots_empresa — F73 (0259): o registro dos snapshots por empresa; só as funções da F73 (definer) o leem e o escrevem (o painel lê pela função da plataforma).
  --
  -- ⚠ A asserção 4 confere esta lista no SENTIDO CONTRÁRIO: nome aqui que passe a TER
  -- policy de SELECT também REPROVA. Exceção não sobrevive ao motivo que a criou.
  -- =======================================================================
  -- (F68B: senha_tentativas saiu — a 0217 a derrubou; a lista de mão dupla reprova a volta.)
  k_sem_select text[] := array['senhas_acesso', 'ambiente', 'empresas', 'plataforma_admins',
                               'backups_migration', 'sessoes_visualizador', 'porta_tentativas', 'empresa_dominios',
                               'eventos_plataforma', 'snapshots_empresa'];

  -- =======================================================================
  -- A LEITURA PELO RECORTE (F72, 10/12/2026, migrations 0249–0253).
  --
  -- HISTÓRIA (até a F72): "o piso de leitura congelado" (R-ACC-25, migration 0070). O
  -- piso era `(select public.papel_atual()) is not null` e estava EXATAMENTE nas
  -- policies de SELECT destas tabelas (15 até a F55; a F56 acrescentou as quatro do
  -- vocabulário do import; a F62, `membros`); a F66 (0175–0178) pôs o recorte de
  -- empresa em AND com ele, e a 6a de então exigia que cada uma CITASSE o piso.
  --
  -- HOJE: a F72 apagou o piso das 19. A leitura delas é o RECORTE sozinho,
  -- `empresa_id = any (array (select public.empresas_do_membro()))` — o desativado, o
  -- tirado e o arquivado continuam lendo zero, agora porque `empresas_do_membro()` é
  -- vazia para eles (o mesmo filtro de membership ativa e perfil vivo que dava o piso
  -- nulo — a prova caso a caso no PLAN-F72.md §3). A asserção 6a se INVERTEU: nenhuma
  -- policy de `public` ou de `storage` cita `papel_atual()`; a 6a-quater exige das 19 o
  -- texto EXATO do recorte, na forma que o Postgres guarda — a igualdade de texto, como a
  -- 6a-ter faz para `profiles` (a normalização do `pg_policies.qual` é estável: o mesmo
  -- comando sempre volta como `(empresa_id = ANY (ARRAY( SELECT empresas_do_membro() AS
  -- empresas_do_membro)))`).
  -- =======================================================================
  k_leitura_recorte text[] := array[
    'anotacoes', 'ativos', 'colaboradores', 'filiais', 'import_prefixos_patrimonio',
    'import_termos_categoria', 'import_termos_estado', 'itens', 'kits_modelos',
    'lancamentos_item', 'membros', 'motivos', 'movimentacoes', 'operador_filiais',
    'pendencias_item', 'relatorios_gerados', 'termos_gerados', 'tipos_item',
    'unidades_apelidos'
  ];

  -- F67 (13/11/2026): `profiles` SAIU do piso — a policy de SELECT dela não tinha par (a tabela não
  -- tem `empresa_id`), e o piso passou a "o cargo mais forte em ALGUMA empresa" (0188). Sem par, ele
  -- daria a quem é só de outra empresa a leitura dos perfis da WAP. A 0187 a passou à forma por
  -- empresa com a legada EXPLÍCITA (`papel_na_empresa(empresa_legada()) is not null`), que mantém o
  -- gate da 0070 (desativado não lê) — destino F69, a leitura de perfis por empresa. A 6a-bis
  -- confere a forma; a 6c a conta no universo.
  -- F69 (01/12/2026): a lista ESVAZIOU — a 0221 tirou `profiles` dela (a policy de SELECT passou a `perfis_de_colegas()`, o
  -- recorte pelos colegas de empresa, sem a legada explícita). Fica vazia de propósito: a 6a-bis agora afirma que NENHUMA
  -- policy de SELECT de public cita a legada, e a lista só volta a ter entrada por decisão escrita.
  k_piso_legada text[] := array[]::text[];

  -- F69 (01/12/2026): as tabelas SEM `empresa_id` cuja policy de SELECT lê pelos COLEGAS DE EMPRESA — `id = any (array (select
  -- public.perfis_de_colegas()))` (0221): os perfis com membership numa empresa de quem lê (leitor membro ATIVO; o próprio
  -- leitor está no conjunto). Sem piso `papel_atual` e sem a legada. A 6a-ter confere a forma; a 6c a aceita no universo.
  k_piso_colegas text[] := array['profiles'];

  -- As TRÊS cuja LEITURA é decidida pelo CARGO em vez do recorte do membro, e por quê — congeladas junto, para que uma
  -- delas afrouxar para o recorte de todo membro (ou para o piso de antes da F72) reprove:
  --   · eventos_admin (0065) e import_logs (0063) — o conjunto `empresas_de_admin()` (desde a F72B, 0256, sozinho; até
  --     ela, em AND com o piso `e_admin()`): auditoria e trilha do import não são matéria de todo logado.
  --   · _bkp_relatorios_gerados_f6a (0128) — `e_dev_na(empresa_legada())` (0187): histórico congelado.
  -- F72B (10/12/2026): até aqui `k_piso_cargo` — o nome dizia "piso de cargo", que a F72B tirou; a lista é a mesma.
  k_leitura_por_cargo text[] := array['eventos_admin', 'import_logs', '_bkp_relatorios_gerados_f6a'];

  -- =======================================================================
  -- AS 8 POLICIES DE `storage.objects`, congeladas nominalmente.
  -- Dois buckets: `termos` (0021, endurecido por 0069/0070/0072) e `backups-import`
  -- (0031, endurecido por 0066). Policy nova em Storage REPROVA até ser decidida.
  -- =======================================================================
  k_storage text[] := array[
    'termos leitura operador', 'termos insere operador',
    'termos atualiza operador', 'termos apaga operador',
    'backups-import leitura operador', 'backups-import insere operador',
    'backups-import atualiza operador', 'backups-import apaga operador'
  ];

  -- As funções do MODELO DE ACESSO. Uma policy de Storage que não cite NENHUMA delas
  -- está decidindo só por `bucket_id` — a forma que esta fase proíbe.
  --
  -- ⚠ `pode_ler_arquivo_termo` entrou na F50 (0129) e a entrada é OBRIGATÓRIA, não
  -- cosmética: a policy "termos leitura operador" deixou de citar `papel_atual`
  -- diretamente e passou a chamar a função nova, que o encapsula. Sem o nome aqui,
  -- esta asserção acusaria a policy de "decidir só por bucket_id" — exatamente o
  -- oposto do que a 0129 fez.
  -- F72 (10/12/2026): `papel_atual` SAIU desta lista. Nenhuma das 8 a cita (a 0198 trocou o corpo de
  -- `pode_ler_arquivo_termo` para `papel_na_empresa(t.empresa_id)`), e a 6a invertida reprova a policy de
  -- `storage` que a cite; com o nome aqui, uma policy de Storage só com o piso passaria nesta asserção 7.
  -- F72B (10/12/2026): `e_admin`, `e_dev` e `pode_escrever` SAÍRAM pelo mesmo motivo — nenhuma das 8 as cita (medido na
  -- mesa, cadeia até a 0258: backups por `empresa_do_caminho_backup` + `empresas_de_admin`/`e_admin_na`; termos por
  -- `pode_escrever_arquivo_termo`/`pode_ler_arquivo_termo`), as três não existem mais (0193, 0258) e a 6a reprova a
  -- policy que as cite. Com os nomes aqui, uma policy de Storage só com o cargo sem empresa passaria nesta asserção 7.
  k_funcoes_acesso text[] := array[
    'pode_escrever_filial',
    'pode_escrever_termo', 'pode_escrever_arquivo_termo', 'pode_ler_arquivo_termo',
    -- F67B (16/11/2026): o backup pela EMPRESA DO CAMINHO (a 0199) — o nome por extenso, não por acaso de substring
    'empresas_de_admin', 'empresa_do_caminho_backup', 'caminho_backup_legado'
  ];

  -- =======================================================================
  -- A PUBLICATION DO REALTIME, congelada.
  -- `movimentacoes` entrou pela 0009; `lancamentos_item` e `anotacoes` pela 0018.
  -- Mais nada entrou desde então, e a AUSÊNCIA é decisão: a 0050 escreve, ao criar
  -- `pendencias_item`, que ela "NÃO entra na publication de realtime (/pendencias não
  -- usa realtime)". Por isso a asserção 9 congela o conjunto nos DOIS sentidos.
  -- =======================================================================
  k_realtime text[] := array['movimentacoes', 'lancamentos_item', 'anotacoes'];

  -- =======================================================================
  -- F59 — A DOUTRINA DO PREDICADO (emenda F59 da MATRIZ-REGRAS, R-ACC-63 em diante)
  --
  -- O UNIVERSO CONGELADO. As 54 policies de `public` (53 até a F61; a F62 acrescenta a de
  -- `membros` — NENHUMA das 53 mudou, provado byte a byte nos dois bancos), por
  -- `tabela / policy`; as 8 de
  -- `storage.objects` continuam em `k_storage` (uma fonte por fato). É ESTE conjunto
  -- que a trava de mesa (`src/lib/validators/policies-initplan.test.ts`) compara com o
  -- replay das migrations, e que 10a/10b comparam com `pg_policies`: a mesa e o banco
  -- julgam o MESMO universo por asserção, nos dois lados — não por uma conferência de
  -- um dia. Policy nova em `public` reprova até ser decidida, como em Storage desde a F48.
  -- =======================================================================
  k_policies_public text[] := array[
    '_bkp_relatorios_gerados_f6a / dev le backup f6a',
    'anotacoes / leitura operador', 'anotacoes / operador anota',
    'ativos / leitura operador', 'ativos / operador atualiza', 'ativos / operador insere',
    'colaboradores / admin atualiza colaborador', 'colaboradores / escrita cria colaborador',
    'colaboradores / leitura operador',
    'eventos_admin / admin le auditoria',
    'filiais / admin apaga', 'filiais / admin atualiza', 'filiais / admin insere', 'filiais / leitura operador',
    'import_logs / leitura operador', 'import_logs / operador insere',
    'import_prefixos_patrimonio / leitura operador', 'import_termos_categoria / leitura operador',
    'import_termos_estado / leitura operador',
    'itens / admin apaga', 'itens / admin atualiza', 'itens / escrita cria item', 'itens / leitura operador',
    'kits_modelos / admin apaga', 'kits_modelos / admin atualiza', 'kits_modelos / admin insere',
    'kits_modelos / leitura operador',
    'lancamentos_item / leitura operador', 'lancamentos_item / operador lanca',
    'membros / leitura operador',
    'motivos / admin apaga', 'motivos / admin atualiza', 'motivos / admin insere', 'motivos / leitura operador',
    'movimentacoes / leitura operador', 'movimentacoes / operador insere',
    'operador_filiais / leitura operador',
    'pendencias_item / pendencias_item admin reabre', 'pendencias_item / pendencias_item leitura operador',
    'pendencias_item / pendencias_item operador resolve',
    'profiles / atualiza proprio perfil', 'profiles / leitura operador',
    'relatorios_gerados / leitura operador', 'relatorios_gerados / operador gera',
    'termos_gerados / leitura operador', 'termos_gerados / operador apaga', 'termos_gerados / operador atualiza',
    'termos_gerados / operador insere',
    'tipos_item / admin atualiza tipo', 'tipos_item / admin insere tipo', 'tipos_item / leitura operador',
    'unidades_apelidos / admin apaga apelido', 'unidades_apelidos / admin insere apelido',
    'unidades_apelidos / leitura operador'
  ];

  -- =======================================================================
  -- AS EXCEÇÕES DA DOUTRINA — a FONTE ÚNICA (Decisão 2 da F48).
  --
  -- Uma entrada por OCORRÊNCIA `schema.tabela / policy / função` — NUNCA por nome de
  -- função: por nome, `pode_escrever_filial` entraria numa policy nova da F66 sem
  -- ninguém decidir. Quando a exceção é de R3, o terceiro campo é `sub-select`.
  --
  -- NA LINHA de cada entrada: a migration da última alteração da policy, o `motivo:` e
  -- o `destino:` — a fase que elimina a ocorrência, ou `permanente` quando a policy
  -- decide sobre o PRÓPRIO objeto (o arquivo pelo `name`, o termo pelos `ativo_ids`, a
  -- coerência do estorno pelos seus campos). A trava de mesa LÊ este array como texto e
  -- exige o formato; as asserções 11a/11b o conferem contra o catálogo nos DOIS sentidos.
  --
  -- ⚠ CATRACA QUE SÓ ENCOLHE. Quem conserta a policy TIRA a linha — a 11b reprova
  -- exceção sem ocorrência viva. Acrescentar linha é decisão de fase, com ata.
  -- F66 (24/09/2026): as seis de `pode_escrever_filial` saíram — a 0176 trocou cada uma pela forma de PARES sobre
  -- `unidades_de_escrita()` (`k_recorte_unidade`, a 16c/16d do bloco 6). A lista foi de 18 para 12.
  --
  -- ⚠ NÃO É A LISTA DA R-ACC-57. `definer_sem_tenant.sql` pergunta se a `security
  -- definer` confere escopo NO CORPO; esta pergunta se a POLICY passa a linha para uma
  -- função — `array_length` nem é definer. Fatos diferentes, listas diferentes.
  --
  -- ⚠ Nos comentários das entradas: nada de aspa simples, e o array fecha sozinho na
  -- última linha — o leitor da mesa casa este trecho como texto.
  -- =======================================================================
  k_excecoes_predicado text[] := array[
    'public.lancamentos_item / operador lanca / estorno_item_coerente', -- 0068 · motivo: coerência do próprio registro, o estorno aponta lançamento da mesma filial e do mesmo item · destino: permanente
    'public.termos_gerados / operador apaga / pode_escrever_termo', -- 0069 · motivo: o termo decide pelos próprios ativo_ids, e apagar exige escrever na filial de todos eles · destino: permanente
    'public.termos_gerados / operador atualiza / array_length', -- 0069 · motivo: built-in imutável sobre o próprio array, que recusa termo sem ativo, de custo desprezível · destino: permanente
    'public.termos_gerados / operador atualiza / pode_escrever_termo', -- 0069 · motivo: o termo decide pelos próprios ativo_ids, e atualizar exige escrever na filial de todos eles · destino: permanente
    'public.termos_gerados / operador atualiza / termo_ancora_coerente', -- 0069 · motivo: coerência das âncoras do próprio termo, as movimentações batem com os ativos dele · destino: permanente
    'public.termos_gerados / operador insere / array_length', -- 0069 · motivo: built-in imutável sobre o próprio array, que recusa termo sem ativo, de custo desprezível · destino: permanente
    'public.termos_gerados / operador insere / pode_escrever_termo', -- 0069 · motivo: o termo decide pelos próprios ativo_ids, e emitir exige escrever na filial de todos eles · destino: permanente
    'public.termos_gerados / operador insere / termo_ancora_coerente', -- 0069 · motivo: coerência das âncoras do próprio termo, as movimentações batem com os ativos dele · destino: permanente
    'storage.objects / backups-import apaga operador / empresa_do_caminho_backup', -- 0199 · motivo: o backup decide pelo próprio name, que carrega a empresa dona no 2º segmento · destino: permanente (F67B)
    'storage.objects / backups-import atualiza operador / empresa_do_caminho_backup', -- 0199 · motivo: o backup decide pelo próprio name, que carrega a empresa dona no 2º segmento · destino: permanente (F67B)
    'storage.objects / backups-import insere operador / empresa_do_caminho_backup', -- 0199 · motivo: o backup decide pelo próprio name, que carrega a empresa dona no 2º segmento · destino: permanente (F67B)
    'storage.objects / backups-import leitura operador / caminho_backup_legado', -- 0199 · motivo: a cláusula legada fechada da decisão 16/11-1, a forma antiga pelo próprio name, só leitura e só o admin da WAP · destino: permanente (F67B)
    'storage.objects / backups-import leitura operador / empresa_do_caminho_backup', -- 0199 · motivo: o backup decide pelo próprio name, que carrega a empresa dona no 2º segmento · destino: permanente (F67B)
    'storage.objects / termos apaga operador / pode_escrever_arquivo_termo', -- 0072 · motivo: o arquivo decide pelo próprio name, que aponta a linha dona do .docx · destino: permanente (revista na F67B: a linha, nunca o caminho)
    'storage.objects / termos atualiza operador / pode_escrever_arquivo_termo', -- 0072 · motivo: o arquivo decide pelo próprio name, que aponta a linha dona do .docx · destino: permanente (revista na F67B: a linha, nunca o caminho)
    'storage.objects / termos insere operador / pode_escrever_arquivo_termo', -- 0072 · motivo: o arquivo decide pelo próprio name, que aponta a linha dona do .docx · destino: permanente (revista na F67B: a linha, nunca o caminho)
    'storage.objects / termos leitura operador / pode_ler_arquivo_termo' -- 0129 · motivo: o falso içamento, o select em volta não iça e a função recebe o name da linha; desde a F67B ela lê pelo join com a linha dona · destino: permanente (F67B)
  ];

  -- A GUARDA DO ANALISADOR DE ÁRVORE (10d): o que cada árvore SINTÉTICA tem de
  -- produzir, `caso:achado`. As árvores que passam (cast, embrulhada, forma-alvo,
  -- pares) não aparecem aqui — e por isso qualquer achado delas também reprova.
  k_guarda_esperada text[] := array[
    'r1-coluna:r1', 'r1-falso-icamento:r1', 'r1-expressao:r1', 'r2-solta:r2',
    'r3-le-tabela:r3a', 'r3-correlacionado:r3b', 'setof-array:setof', 'no-desconhecido:desconhecido'
  ];

  -- Os tipos de nó que o analisador sabe ler. FALHA FECHADA: tipo fora desta lista
  -- numa árvore de policy reprova (10c) — agregado, janela, CTE, união, XML, JSON e
  -- `nextval` ficam de fora de propósito: a doutrina não os aceita num predicado.
  k_nos_conhecidos text[] := array[
    'QUERY', 'FROMEXPR', 'JOINEXPR', 'RANGETBLREF', 'RANGETBLENTRY', 'RANGETBLFUNCTION',
    'RTEPERMISSIONINFO', 'ALIAS', 'TARGETENTRY', 'SORTGROUPCLAUSE',
    'BOOLEXPR', 'OPEXPR', 'DISTINCTEXPR', 'NULLIFEXPR', 'SCALARARRAYOPEXPR', 'ROWCOMPAREEXPR',
    'NULLTEST', 'BOOLEANTEST', 'VAR', 'CONST', 'PARAM', 'SUBLINK', 'FUNCEXPR',
    'RELABELTYPE', 'COERCEVIAIO', 'ARRAYCOERCEEXPR', 'CONVERTROWTYPEEXPR', 'COLLATEEXPR',
    'CASEEXPR', 'CASEWHEN', 'CASETESTEXPR', 'ARRAYEXPR', 'ROWEXPR', 'COALESCEEXPR',
    'MINMAXEXPR', 'SQLVALUEFUNCTION', 'FIELDSELECT', 'SUBSCRIPTINGREF'
  ];

  -- O estado do laço da árvore (F59). Pilha em arrays paralelos: plpgsql não tem struct.
  v_arv       record;
  v_tok       text;
  v_campo     text;
  v_tipos     text[];
  v_func      bigint[];
  v_real      boolean[];
  v_retset    boolean[];
  v_alvoarr   boolean[];
  v_linha     boolean[];
  v_num1      bigint[];
  v_num2      bigint[];
  v_prof      int;
  v_topo      int;
  v_k         int;
  v_dentro    boolean;
  v_achou     boolean;
  v_m         text[];
  v_arvores   int := 0;
  v_chamadas  int := 0;
  v_nos       int := 0;
  v_casos     int := 0;
  v_r1        text[] := '{}';
  v_r2        text[] := '{}';
  v_r3a       text[] := '{}';
  v_r3b       text[] := '{}';
  v_setof     text[] := '{}';
  v_desc      text[] := '{}';
  v_vivas     text[];
  v_obtida    text[] := '{}';
  v_f_linha   oid;
  v_f_sem     oid;
  v_f_uid     oid;
  -- F63 — o bloco 5 (a chave de recorte no acervo): uma leitura de catálogo só, em arrays.
  v_l1_tab    text[];
  v_l1_def    text[];
  v_l1_lote   boolean[];
  -- F64 — o lote 2 no mesmo bloco 5: a leitura de catálogo das onze, em arrays.
  v_l2_tab    text[];
  v_l2_def    text[];
  -- F66 — o bloco 6 (o recorte): o laço da árvore do RECORTE, com assinatura por nó (pilha em arrays paralelos).
  v_rc        record;
  v_rc_tipos  text[];
  v_rc_campos text[];
  v_rc_filhos text[];
  v_rc_conj   boolean[];
  v_rc_bool   text[];
  v_rc_topo   int;
  v_rc_campo  text;
  v_rc_tok    text;
  v_rc_sig    text;
  v_rc_canon  text[];
  v_rc_fora   int;
  v_rc_pc     int;
  v_rc_pt     int;
  v_rc_pcol   int;         -- pares na conjunção cujo segundo membro é a coluna filial_id da linha
  v_rc_psnap  int;         -- pares na conjunção cujo segundo membro é a filial do snapshot (só onde há snapshot_anterior)
  v_rc_pmal   int;         -- pares (em qualquer lugar) com o segundo membro fora das duas formas
  v_re_par_col  text;
  v_re_par_snap text;
  v_op_int2   oid;
  v_op_jtexto oid;
  v_rc_funcs  bigint[];
  v_re_canon  text;
  v_re_pares  text;
  v_op_uuid   oid;
  v_f_unid    oid;
  v_rr_chave  text[] := '{}';
  v_rr_tipo   text[] := '{}';
  v_rr_coluna boolean[] := '{}';
  v_rr_canon  text[] := '{}';
  v_rr_fora   int[] := '{}';
  v_rr_pc     int[] := '{}';
  v_rr_pt     int[] := '{}';
  v_rr_pcol   int[] := '{}';
  v_rr_psnap  int[] := '{}';
  v_rr_pmal   int[] := '{}';
  v_rr_funcs  text[] := '{}';
  v_rr_casos  int := 0;
  v_rc_obtida text[] := '{}';
begin
  -- ===============================================================
  -- BLOCO 1 — AS POLICIES DE `public`
  -- ===============================================================

  -- ---------------------------------------------------------------
  -- 1 — A TABELA-VERDADE cobre TODA tabela de `public`, nos dois sentidos.
  --     relkind r = tabela, p = particionada (o mesmo recorte da asserção 2 de
  --     `seguranca_catalogo.sql`, para os dois arquivos falarem do mesmo universo).
  -- ---------------------------------------------------------------
  select count(*) into v_univ
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p');

  select count(*), coalesce(string_agg(c.relname, ', ' order by c.relname), '')
    into v_cnt, v_lista
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p')
     and not (c.relname = any (k_negocio)) and not (c.relname = any (k_infra));
  if pg_temp.assert_zero_de(
       '1a toda tabela de public está CLASSIFICADA negócio × infra' ||
       case when v_cnt > 0 then ' — não classificada(s): ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  select count(*), coalesce(string_agg(nome, ', ' order by nome), '')
    into v_cnt, v_lista
    from unnest(k_negocio || k_infra) as nome
   where not exists (
     select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relname = nome
   );
  if pg_temp.assert_zero_de(
       '1b todo nome classificado ainda existe no catálogo' ||
       case when v_cnt > 0 then ' — fantasma(s): ' || v_lista else '' end,
       v_cnt, (array_length(k_negocio, 1) + array_length(k_infra, 1))::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 2 — Toda tabela de NEGÓCIO tem policy de SELECT viva, salvo a lista NOMINAL.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(nome, ', ' order by nome), '')
    into v_cnt, v_lista
    from unnest(k_negocio) as nome
   where not (nome = any (k_sem_select))
     and not exists (
       select 1 from pg_policies p
        where p.schemaname = 'public' and p.tablename = nome and p.cmd in ('SELECT', 'ALL')
     );
  if pg_temp.assert_zero_de(
       '2 toda tabela de NEGÓCIO tem policy de SELECT' ||
       case when v_cnt > 0 then ' — sem SELECT e sem exceção declarada: ' || v_lista else '' end,
       v_cnt, array_length(k_negocio, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 3 — INFRA NÃO É ISENÇÃO. Toda tabela de `public` sem policy de SELECT — negócio
  --     OU infra — tem de estar na lista NOMINAL de deny-all.
  --
  --     ⚠ ESTA É A ASSERÇÃO QUE FECHA O BURACO DA CATEGORIA. Sem ela, classificar uma
  --     tabela como "infra" seria uma isenção por categoria disfarçada — e uma tabela
  --     de infra nova, nascida sem policy nenhuma, entraria sem nada acusar. É o mesmo
  --     defeito da isenção por prefixo `_` que a F47 arrancou de
  --     `seguranca_catalogo.sql`, só que com outro nome.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(c.relname, ', ' order by c.relname), '')
    into v_cnt, v_lista
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p')
     and not (c.relname = any (k_sem_select))
     and not exists (
       select 1 from pg_policies p
        where p.schemaname = 'public' and p.tablename = c.relname and p.cmd in ('SELECT', 'ALL')
     );
  if pg_temp.assert_zero_de(
       '3 nenhuma tabela de public fica sem SELECT por CATEGORIA' ||
       case when v_cnt > 0 then ' — sem SELECT e fora da lista nominal: ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 4 — A SIMETRIA da lista de exceções: nome declarado deny-all que passe a TER
  --     policy de SELECT reprova. Sem esta metade, uma exceção sobreviveria ao motivo
  --     que a criou e ninguém saberia — que é como uma lista de exceções apodrece.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(nome, ', ' order by nome), '')
    into v_cnt, v_lista
    from unnest(k_sem_select) as nome
   where exists (
     select 1 from pg_policies p
      where p.schemaname = 'public' and p.tablename = nome and p.cmd in ('SELECT', 'ALL')
   );
  if pg_temp.assert_zero_de(
       '4 toda exceção deny-all ainda descreve o banco' ||
       case when v_cnt > 0 then ' — ganhou policy de SELECT: ' || v_lista else '' end,
       v_cnt, array_length(k_sem_select, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 4-bis — `force row level security` DESLIGADO em TODA tabela de `public`.
  --
  --     A regra é R-ACC-29 (emenda F48 da MATRIZ-REGRAS), e ela existia só em PROSA —
  --     a `0070` explica as duas razões, e nenhuma asserção do repositório conferia que
  --     a proibição está sendo cumprida. Este é o par executável dela.
  --
  --     ⚠ E a proibição vale para as 21 tabelas, não só para as 4 que a `0070` cita.
  --     `force row level security` faz a RLS valer TAMBÉM PARA O DONO, e o sistema
  --     inteiro conta com o contrário:
  --       (1) em `profiles`, `papel_atual()` lê `profiles` e a policy de `profiles`
  --           chama `papel_atual()`. O ciclo só não fecha porque a função roda como o
  --           dono, que ignora RLS na própria tabela "salvo FORCE ROW LEVEL SECURITY"
  --           (0070:50-57). Ligá-lo derruba o sistema com `42P17` em TODA leitura,
  --           para TODO MUNDO, ao mesmo tempo.
  --       (2) em `ativos`, `movimentacoes` e `pendencias_item`, `aplicar_movimentacao`
  --           e o gatilho da `0051` escrevem FORA de policy contando com o mesmo bypass
  --           (0070:58-62). Ligá-lo quebra o registro de movimentação.
  --     Falha ruidosa, não silenciosa — e é justamente por ser ruidosa que ninguém
  --     nunca a escreveu como asserção. Ela custa uma linha e fecha a superfície.
  --     ⚠ MEDIDO NA F62 (22/09/2026): (1) e (2) não acontecem nos nossos bancos. O dono
  --     (`postgres`) tem BYPASSRLS no banco hospedado e é superusuário no CI, e o atributo
  --     vence o `force` — com `force` em `membros`, a leitura segue normal (cenário 9o de
  --     `isolamento_tenant.sql`, que também trava a premissa real: o atributo do dono). A
  --     proibição fica: o `force` não protege nada aqui e só mudaria de comportamento no
  --     dia em que o dono mudasse. Ver a emenda F62 da R-ACC-29.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(c.relname, ', ' order by c.relname), '')
    into v_cnt, v_lista
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relforcerowsecurity;
  if pg_temp.assert_zero_de(
       '4-bis `force row level security` desligado em toda tabela de public (R-ACC-29)' ||
       case when v_cnt > 0 then ' — ligado em: ' || v_lista || ' (proibido — R-ACC-29; o efeito real está no 9o de isolamento_tenant.sql)' else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 5 — NENHUMA POLICY, EM NENHUM VERBO, COM PREDICADO EQUIVALENTE A `true`.
  --
  --     `qual` é o `using` e `with_check` é o `with check`, ambos normalizados pelo
  --     Postgres: `using (true)` volta como a string `true`. Cobre `public` E
  --     `storage.objects` de uma vez — a porta é a mesma.
  --
  --     Ela nasce verde, e isso foi trabalho de outras fases: as dezenas de
  --     `using (true)` das migrations 0001/0005/0010/0014/0015/0017/0021 foram todas
  --     substituídas por `alter policy` nas 0059→0107. O último `with check (true)`
  --     vivo era o do INSERT de `import_logs`, deixado de propósito pela 0063:229 e
  --     fechado pela 0067:99. A própria 0067 traz, no rodapé, a consulta que esta
  --     asserção transforma em permanente, com o "esperado: 0 linhas" escrito ao lado.
  -- ---------------------------------------------------------------
  select count(*) into v_univ
    from pg_policies p
   where p.schemaname in ('public', 'storage');

  select count(*), coalesce(string_agg(p.schemaname || '.' || p.tablename || ' / ' || p.policyname, ', '
                                       order by p.schemaname, p.tablename, p.policyname), '')
    into v_cnt, v_lista
    from pg_policies p
   where p.schemaname in ('public', 'storage')
     and (btrim(coalesce(p.qual, ''), '() ') = 'true' or btrim(coalesce(p.with_check, ''), '() ') = 'true');
  if pg_temp.assert_zero_de(
       '5 nenhuma policy com predicado equivalente a `true`' ||
       case when v_cnt > 0 then ' — sempre-verdadeira(s): ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 6 — A LEITURA É O RECORTE, e o piso `papel_atual()` não está em policy nenhuma.
  --     Até a F72 a 6a exigia o piso nas policies de SELECT congeladas; a F72 (0249–0253)
  --     o apagou e a asserção se INVERTEU (decisão 5 do PLAN-F72):
  --     6a: NENHUMA policy de `public` ou de `storage` cita `papel_atual()`, no USING ou
  --         no WITH CHECK → a volta do piso (que é redundante com o recorte e, sozinho,
  --         daria a quem é membro de uma empresa a leitura de todas) reprova aqui.
  --     6a-quater: as policies de SELECT de `k_leitura_recorte` são EXATAMENTE o recorte —
  --         o texto normalizado, nome, SELECT, `{authenticated}`, permissiva, sem WITH CHECK.
  --         Um `using (true)`, uma função de conjunto trocada ou um termo a mais reprovam.
  --     6b: tabela de CARGO cuja policy de SELECT passou a citar o piso → alguém
  --         afrouxou um SELECT de cargo (`e_admin`/`e_dev`) para "todo logado ativo".
  --     F72B (10/12/2026, decisão 5 do PLAN-F72B): a 6a passa a reprovar também o PISO DE CARGO — `e_admin()`,
  --         `pode_escrever()` e `e_dev()` — além de `papel_atual()`: o cargo sem empresa não está em policy nenhuma (a
  --         0254–0257 o tirou das 24 que o tinham; a 0258 derrubou as três funções; `e_dev()` saiu na 0193). A busca é por
  --         NOME DE FUNÇÃO com fronteira de palavra e o parêntese (`\me_admin\(`): sem a fronteira, `e_admin` casaria
  --         dentro de `empresas_de_admin()`, e `e_dev` dentro de `e_dev_na()` — nas duas, a forma de hoje. O `papel_atual`
  --         continua também por substring, como na F72 (qualquer menção reprova).
  --     6a-quinquies: as 24 de `k_cargo_por_conjunto` são EXATAMENTE a forma do conjunto do cargo (abaixo).
  -- ---------------------------------------------------------------
  select count(*) into v_univ
    from pg_policies p where p.schemaname in ('public', 'storage');

  select count(*), coalesce(string_agg(p.schemaname || '.' || p.tablename || ' / ' || p.policyname, ', '
                                       order by p.schemaname, p.tablename, p.policyname), '')
    into v_cnt, v_lista
    from pg_policies p
   where p.schemaname in ('public', 'storage')
     and (coalesce(p.qual, '') ilike '%papel_atual%' or coalesce(p.with_check, '') ilike '%papel_atual%'
          or coalesce(p.qual, '') ~ '\m(e_admin|pode_escrever|e_dev)"?\s*\('
          or coalesce(p.with_check, '') ~ '\m(e_admin|pode_escrever|e_dev)"?\s*\(');
  if pg_temp.assert_zero_de(
       '6a nenhuma policy de public ou de storage cita o cargo sem empresa: papel_atual() (a F72 revogou o piso de leitura), e_admin(), pode_escrever() ou e_dev() (a F72B revogou o piso de cargo)' ||
       case when v_cnt > 0 then ' — cita: ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- 6a-quater — F72: as policies de SELECT de `k_leitura_recorte` leem pelo recorte e por mais nada. Uma por tabela
  -- (o nome de hoje: "leitura operador", e "pendencias_item leitura operador" em `pendencias_item`), na forma exata.
  -- Tabela da lista com policy de SELECT a mais (permissiva ou não) também reprova: a leitura é UMA decisão.
  select count(*), coalesce(string_agg(nome, ', ' order by nome), '')
    into v_cnt, v_lista
    from unnest(k_leitura_recorte) as nome
   where (select count(*) from pg_policies p
           where p.schemaname = 'public' and p.tablename = nome and p.cmd = 'SELECT') <> 1
      or not exists (
     select 1 from pg_policies p
      where p.schemaname = 'public' and p.tablename = nome and p.cmd = 'SELECT'
        and p.policyname = case when nome = 'pendencias_item' then 'pendencias_item leitura operador'
                                else 'leitura operador' end
        and p.permissive = 'PERMISSIVE'
        and p.roles = array['authenticated']::name[]
        and coalesce(p.qual, '') = '(empresa_id = ANY (ARRAY( SELECT empresas_do_membro() AS empresas_do_membro)))'
        and p.with_check is null
   );
  if pg_temp.assert_zero_de(
       '6a-quater as ' || array_length(k_leitura_recorte, 1) ||
       ' policies de leitura do acervo são EXATAMENTE o recorte empresa_id = any (array (select empresas_do_membro()))' ||
       case when v_cnt > 0 then ' — fora da forma: ' || v_lista else '' end,
       v_cnt, array_length(k_leitura_recorte, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- 6a-quinquies — F72B (10/12/2026, decisão 5 do PLAN-F72B): as 24 de `k_cargo_por_conjunto`, por NOME, são EXATAMENTE a
  -- forma do conjunto do cargo — uma só policy com aquele nome, o comando da lista, PERMISSIVE, `{authenticated}`, e cada
  -- árvore do comando (USING em SELECT/UPDATE/DELETE, WITH CHECK em INSERT/UPDATE; a outra NULL) igual, com os espaços
  -- colapsados, a `(empresa_id = ANY (ARRAY( SELECT <conjunto>() AS <conjunto>)))`; `pendencias_item admin reabre` com o
  -- texto inteiro (o par de `unidades_de_escrita()` e o `status`: `resolvida` no USING, `aberta` no WITH CHECK). O piso de
  -- volta (em qualquer forma), o conjunto trocado (o de escrita numa de admin, o recorte do membro), um termo a mais ou a
  -- menos reprovam aqui — e a 6a e a 16a dizem qual foi o defeito. Os textos foram lidos da cadeia aplicada (mesa PGlite e
  -- os dois bancos, PLAN-F72B §2).
  select count(*), coalesce(string_agg(split_part(e, '|', 1), ', ' order by e), '')
    into v_cnt, v_lista
    from unnest(k_cargo_por_conjunto) as e
   where (select count(*) from pg_policies p
           where p.schemaname || '.' || p.tablename || ' / ' || p.policyname = split_part(e, '|', 1)) <> 1
      or not exists (
     select 1
       from pg_policies p
            cross join lateral (select '(empresa_id = ANY (ARRAY( SELECT ' || split_part(e, '|', 3) || '() AS '
                                       || split_part(e, '|', 3) || ')))' as termo) t
            cross join lateral (
              select case when p.policyname = 'pendencias_item admin reabre'
                          then '(' || t.termo || ' AND ((empresa_id, filial_id) IN ( SELECT u.empresa_id, u.filial_id FROM'
                               || ' unidades_de_escrita() u(empresa_id, filial_id))) AND (status = ''resolvida''::text))'
                          else t.termo end as usando,
                     case when p.policyname = 'pendencias_item admin reabre'
                          then '(' || t.termo || ' AND ((empresa_id, filial_id) IN ( SELECT u.empresa_id, u.filial_id FROM'
                               || ' unidades_de_escrita() u(empresa_id, filial_id))) AND (status = ''aberta''::text))'
                          else t.termo end as checando) f
      where p.schemaname || '.' || p.tablename || ' / ' || p.policyname = split_part(e, '|', 1)
        and p.cmd = split_part(e, '|', 2)
        and p.permissive = 'PERMISSIVE'
        and p.roles = array['authenticated']::name[]
        and regexp_replace(coalesce(p.qual, '∅'), '\s+', ' ', 'g')
            = case when p.cmd in ('SELECT', 'UPDATE', 'DELETE') then f.usando else '∅' end
        and regexp_replace(coalesce(p.with_check, '∅'), '\s+', ' ', 'g')
            = case when p.cmd in ('INSERT', 'UPDATE') then f.checando else '∅' end
   );
  if pg_temp.assert_zero_de(
       '6a-quinquies as ' || array_length(k_cargo_por_conjunto, 1) ||
       ' policies de escrita e de /admin que tinham o piso de cargo são EXATAMENTE o conjunto do cargo (empresas_de_admin ou empresas_de_escrita), sem o piso' ||
       case when v_cnt > 0 then ' — fora da forma: ' || v_lista else '' end,
       v_cnt, array_length(k_cargo_por_conjunto, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- 6a-bis — F67, reescrita na F69: NENHUMA policy de SELECT de public cita a empresa legada (a forma
  -- `papel_na_empresa(empresa_legada())` da 0187 foi a última, em `profiles`; a 0221 a trocou pelos colegas de empresa).
  -- O universo são as policies de SELECT de public (nunca vazio); `k_piso_legada` segue vazia.
  select count(*) into v_univ
    from pg_policies p where p.schemaname = 'public' and p.cmd = 'SELECT';

  select count(*), coalesce(string_agg(p.tablename || ' / ' || p.policyname, ', ' order by p.tablename, p.policyname), '')
    into v_cnt, v_lista
    from pg_policies p
   where p.schemaname = 'public' and p.cmd = 'SELECT'
     and coalesce(p.qual, '') ilike '%empresa_legada%'
     -- a ÚNICA citação permanente (0187): o backup congelado de uma fase, lido só pelo dev da WAP (e_dev_na da legada)
     and not (p.tablename = '_bkp_relatorios_gerados_f6a' and p.policyname = 'dev le backup f6a');
  if pg_temp.assert_zero_de(
       '6a-bis nenhuma policy de SELECT de public lê pela empresa legada explícita (k_piso_legada está vazia)' ||
       case when v_cnt > 0 then ' — cita a legada: ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- 6a-ter — F69: a policy de SELECT das tabelas de `k_piso_colegas` (`profiles`) é EXATAMENTE `id = any (array (select
  -- perfis_de_colegas()))` — sem o piso (`papel_atual`), sem a legada: quem lê é o colega de empresa, não o cargo mais forte.
  select count(*), coalesce(string_agg(nome, ', ' order by nome), '')
    into v_cnt, v_lista
    from unnest(k_piso_colegas) as nome
   where not exists (
     select 1 from pg_policies p
      where p.schemaname = 'public' and p.tablename = nome and p.cmd = 'SELECT'
        -- a FORMA exata (a revisão adversarial da F69: "cita perfis_de_colegas" aceitaria `exists (select 1 from
        -- perfis_de_colegas())`, que lê TODOS os perfis): o próprio id dentro do conjunto dos colegas, nada além
        and coalesce(p.qual, '') = '(id = ANY (ARRAY( SELECT perfis_de_colegas() AS perfis_de_colegas)))'
        and p.with_check is null
   );
  if pg_temp.assert_zero_de(
       '6a-ter as policies de SELECT por colegas (' || array_length(k_piso_colegas, 1) ||
       ') leem por perfis_de_colegas, sem o piso papel_atual e sem a legada' ||
       case when v_cnt > 0 then ' — fora da forma: ' || v_lista else '' end,
       v_cnt, array_length(k_piso_colegas, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- 6b — F72B (10/12/2026): a lista é `k_leitura_por_cargo` (era `k_piso_cargo`), e o afrouxamento que ela reprova ganhou o
  -- recorte de todo membro (`empresas_do_membro()`) além do piso de antes da F72: as duas formas abririam a auditoria e a
  -- trilha do import a quem só é membro. A 16a já pegava o recorte (pela classe da lista); aqui o defeito tem nome próprio.
  select count(*), coalesce(string_agg(nome, ', ' order by nome), '')
    into v_cnt, v_lista
    from unnest(k_leitura_por_cargo) as nome
   where exists (
     select 1 from pg_policies p
      where p.schemaname = 'public' and p.tablename = nome and p.cmd = 'SELECT'
        and (coalesce(p.qual, '') ilike '%papel_atual%' or coalesce(p.qual, '') ~ '\mempresas_do_membro"?\s*\(')
   );
  if pg_temp.assert_zero_de(
       '6b as ' || array_length(k_leitura_por_cargo, 1) ||
       ' que decidem a LEITURA por CARGO não afrouxaram para o piso papel_atual nem para o recorte de todo membro (empresas_do_membro)' ||
       case when v_cnt > 0 then ' — afrouxada(s): ' || v_lista else '' end,
       v_cnt, array_length(k_leitura_por_cargo, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 6c — O SENTIDO QUE FALTAVA: do CATÁLOGO para a lista.
  --
  --     ⚠ ESTA ASSERÇÃO NASCEU DA REVISÃO ADVERSARIAL DA PRÓPRIA FASE, e o achado era
  --     justo: 6a e 6b varrem `unnest(…)` — as duas vão da LISTA para o catálogo. Sem
  --     esta terceira, uma tabela de negócio NOVA, com policy de SELECT citando
  --     `papel_atual()`, entraria sem reprovar em lugar nenhum: a 1a a cobraria por estar
  --     classificada, a 2 por ter SELECT, e o PISO dela não passaria por decisão nenhuma.
  --     Era exatamente "a lista escrita à mão fingindo ser derivada" que esta fase existe
  --     para não ter — e nos outros conjuntos deste arquivo (`k_negocio`+`k_infra`,
  --     `k_sem_select`, `k_storage`, `k_realtime`) as duas direções já estavam lá. A
  --     assimetria não tinha razão de ser.
  --
  --     O universo é o conjunto das tabelas com policy de SELECT em `public`: toda uma
  --     tem de estar em UMA das listas — a do recorte (a do piso até a F72), a do cargo,
  --     a da legada (vazia) ou a dos colegas.
  -- ---------------------------------------------------------------
  select count(distinct p.tablename) into v_univ
    from pg_policies p
   where p.schemaname = 'public' and p.cmd = 'SELECT';

  select count(*), coalesce(string_agg(distinct p.tablename, ', ' order by p.tablename), '')
    into v_cnt, v_lista
    from pg_policies p
   where p.schemaname = 'public' and p.cmd = 'SELECT'
     and not (p.tablename = any (k_leitura_recorte))
     and not (p.tablename = any (k_leitura_por_cargo))
     and not (p.tablename = any (k_piso_legada))
     and not (p.tablename = any (k_piso_colegas));
  if pg_temp.assert_zero_de(
       '6c toda policy de SELECT de public está numa das listas da leitura (recorte, cargo, legada vazia, colegas)' ||
       case when v_cnt > 0 then ' — não decidida(s): ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ===============================================================
  -- BLOCO 2 — AS POLICIES DE `storage.objects`
  -- ===============================================================

  -- ---------------------------------------------------------------
  -- 7 — NENHUMA POLICY DE STORAGE DECIDE SÓ POR `bucket_id`.
  --
  --     A FORMA PROIBIDA EXISTIU, e está escrita: a 0070:137 documenta a reversão da
  --     policy de leitura de termos como `using (bucket_id = 'termos')` — exatamente o
  --     que esta asserção recusa — e as linhas 0070:202-207 explicam o furo: "certo
  --     quanto ao CARGO, incompleto quanto à SESSÃO: quem foi DESATIVADO continuava
  --     conseguindo `createSignedUrl` de qualquer .docx enquanto o token vivia, e o
  --     .docx traz nome do colaborador, setor e patrimônios".
  --
  --     A régua: o predicado efetivo (o `using` E o `with check`, porque policy de
  --     INSERT só tem o segundo) precisa citar ao menos UMA função do modelo de acesso.
  --     Não é lista de policies — é lista de FUNÇÕES, e por isso uma policy nova de
  --     Storage escrita direito passa sem alteração nenhuma neste arquivo.
  -- ---------------------------------------------------------------
  select count(*) into v_univ
    from pg_policies p where p.schemaname = 'storage' and p.tablename = 'objects';

  select count(*), coalesce(string_agg(p.policyname, ', ' order by p.policyname), '')
    into v_cnt, v_lista
    from pg_policies p
   where p.schemaname = 'storage' and p.tablename = 'objects'
     and not exists (
       select 1 from unnest(k_funcoes_acesso) as f
        where (coalesce(p.qual, '') || ' ' || coalesce(p.with_check, '')) ilike '%' || f || '%'
     );
  if pg_temp.assert_zero_de(
       '7 nenhuma policy de storage.objects decide só por `bucket_id`' ||
       case when v_cnt > 0 then ' — sem noção de acesso: ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 8 — O CONJUNTO de policies de `storage.objects` é o congelado, nos dois sentidos.
  --     Storage é a única superfície do sistema em que uma policy nova pode nascer
  --     pelo painel do Supabase, sem passar por migration nenhuma. Congelar o conjunto
  --     é o que transforma isso em erro de CI em vez de descoberta tardia.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(p.policyname, ', ' order by p.policyname), '')
    into v_cnt, v_lista
    from pg_policies p
   where p.schemaname = 'storage' and p.tablename = 'objects'
     and not (p.policyname = any (k_storage));
  if pg_temp.assert_zero_de(
       '8a nenhuma policy de Storage fora do conjunto congelado' ||
       case when v_cnt > 0 then ' — nova(s): ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  select count(*), coalesce(string_agg(nome, ', ' order by nome), '')
    into v_cnt, v_lista
    from unnest(k_storage) as nome
   where not exists (
     select 1 from pg_policies p
      where p.schemaname = 'storage' and p.tablename = 'objects' and p.policyname = nome
   );
  if pg_temp.assert_zero_de(
       '8b nenhuma policy de Storage congelada sumiu' ||
       case when v_cnt > 0 then ' — ausente(s): ' || v_lista else '' end,
       v_cnt, array_length(k_storage, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ===============================================================
  -- BLOCO 3 — A PUBLICATION DO REALTIME
  -- ===============================================================

  -- ---------------------------------------------------------------
  -- 9 — O CONJUNTO da publication `supabase_realtime` é o congelado, nos dois sentidos.
  --
  --     O Realtime é a única superfície de LEITURA que não aparece em inventário
  --     nenhum — nem no tripwire do viewer, nem em `papeis_rls.sql`. Uma tabela na
  --     publication passa a empurrar cada linha alterada para quem estiver inscrito;
  --     na virada multiempresa isso é um canal direto entre inquilinos.
  --
  --     Os dois sentidos, e o de baixo importa tanto quanto o de cima: a 0050 escreve
  --     que `pendencias_item` NÃO entra ("/pendencias não usa realtime"), ou seja a
  --     AUSÊNCIA é decisão. Tirar uma das três de dentro quebraria a tela que depende
  --     dela sem nada acusar, e é isso que a metade 9b pega.
  -- ---------------------------------------------------------------
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    v_falhas := v_falhas + 1;
    raise warning '✗ 9 a publication `supabase_realtime` não existe — a 0009 não está no ar';
  else
    select count(*) into v_univ
      from pg_publication_tables t
     where t.pubname = 'supabase_realtime' and t.schemaname = 'public';

    select count(*), coalesce(string_agg(t.tablename, ', ' order by t.tablename), '')
      into v_cnt, v_lista
      from pg_publication_tables t
     where t.pubname = 'supabase_realtime' and t.schemaname = 'public'
       and not (t.tablename = any (k_realtime));
    if pg_temp.assert_zero_de(
         '9a nenhuma tabela NOVA na publication do Realtime' ||
         case when v_cnt > 0 then ' — entrou(aram): ' || v_lista else '' end,
         v_cnt, v_univ) then
      v_ok := v_ok + 1;
    else
      v_falhas := v_falhas + 1;
    end if;

    select count(*), coalesce(string_agg(nome, ', ' order by nome), '')
      into v_cnt, v_lista
      from unnest(k_realtime) as nome
     where not exists (
       select 1 from pg_publication_tables t
        where t.pubname = 'supabase_realtime' and t.schemaname = 'public' and t.tablename = nome
     );
    if pg_temp.assert_zero_de(
         '9b nenhuma das ' || array_length(k_realtime, 1) || ' congeladas saiu da publication' ||
         case when v_cnt > 0 then ' — saiu(íram): ' || v_lista else '' end,
         v_cnt, array_length(k_realtime, 1)::bigint) then
      v_ok := v_ok + 1;
    else
      v_falhas := v_falhas + 1;
    end if;
  end if;

  -- ===============================================================
  -- BLOCO 4 — A DOUTRINA DO PREDICADO (F59, 16/09/2026)
  --
  -- O predicado de recorte é `col = any (array (select public.<fn>()))` sobre função
  -- que devolve CONJUNTO — avaliado UMA vez por statement (`InitPlan`). As formas que
  -- rodam por linha estão proibidas, e é aqui que o catálogo VIVO confere isso:
  --   R1 (11a) — nenhuma função recebe dado da LINHA, salvo ocorrência declarada;
  --   R2 (12)  — função sem dado da linha só dentro de `(select …)`;
  --   R3 (13a/13b) — sub-select não lê tabela e não olha a linha;
  --   R-setof (14) — alvo de `array (select …)` devolve conjunto (o erro de EXECUÇÃO do
  --                  fato 21 da ordem F59, que nenhum teste de texto pega).
  --
  -- ⚠ A ÁRVORE, NÃO O TEXTO. `pg_policies.qual` é texto normalizado: diz
  -- `objects.name`, mas não diz se `name` é da linha ou de um FROM interno, nem se a
  -- função devolve conjunto. `pg_policy.polqual`/`polwithcheck` (`pg_node_tree`) dizem:
  --   {VAR :varno 1 :varlevelsup N}  é a LINHA quando N = profundidade de QUERY;
  --   {FUNCEXPR :funcid … :funcretset … :funcformat F}  é chamada (F 1/2 = cast);
  --   {RANGETBLENTRY :rtekind 0 …}  é relação lida;  {SUBLINK :subLinkType 6}  é ARRAY(…).
  -- O laço abaixo tokeniza a árvore com uma pilha, sem função nova e sem `pg_temp` novo.
  --
  -- ⚠ ATRIBUIÇÃO ÚNICA. Referência à linha dentro de sub-select, sob uma função do MESMO
  -- sub-select, é R1 (o falso içamento `(select fn(col))`); sem função entre ela e o
  -- sub-select, é R3. Toda função ancestral da referência conta uma ocorrência R1.
  --
  -- A metade de MESA desta doutrina é `policies-initplan.test.ts`, que lê as MESMAS
  -- listas deste arquivo. O que só a mesa faz: reprovar DDL de policy montado por
  -- `execute`/`format` (o catálogo vê o resultado, não o texto que o gerou). O que só o
  -- catálogo faz: a R-setof (texto não sabe `proretset`) e a paridade com o banco vivo.
  -- ===============================================================

  -- ---------------------------------------------------------------
  -- 10a/10b — O UNIVERSO que a doutrina julga é o congelado, nos dois sentidos.
  -- ---------------------------------------------------------------
  select count(*) into v_univ
    from pg_policies p
   where p.schemaname = 'public';

  select count(*), coalesce(string_agg(c.chave, ', ' order by c.chave), '')
    into v_cnt, v_lista
    from (select p.tablename || ' / ' || p.policyname as chave
            from pg_policies p
           where p.schemaname = 'public') as c
   where not (c.chave = any (k_policies_public));
  if pg_temp.assert_zero_de(
       '10a toda policy de public está no universo congelado da doutrina' ||
       case when v_cnt > 0 then ' — fora do universo (decida e congele): ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  select count(*), coalesce(string_agg(nome, ', ' order by nome), '')
    into v_cnt, v_lista
    from unnest(k_policies_public) as nome
   where not exists (
     select 1 from pg_policies p
      where p.schemaname = 'public' and p.tablename || ' / ' || p.policyname = nome
   );
  if pg_temp.assert_zero_de(
       '10b toda policy do universo congelado ainda existe' ||
       case when v_cnt > 0 then ' — ausente(s): ' || v_lista else '' end,
       v_cnt, array_length(k_policies_public, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- O LAÇO DA ÁRVORE — as árvores REAIS (toda `polqual`/`polwithcheck` de `public` e
  -- `storage`) e as SINTÉTICAS da guarda 10d, pelo MESMO código. As sintéticas são
  -- texto montado à mão com os campos que o laço lê; os `funcid` vêm do catálogo para o
  -- nome resolver. Uma árvore sintética traz o `caso` na terceira coluna (a real, NULL),
  -- e o achado dela vai para `v_obtida` — nunca para os arrays que 10c–14 julgam.
  -- ---------------------------------------------------------------
  v_f_linha := 'public.pode_escrever_filial(smallint)'::regprocedure::oid;
  -- F72B (10/12/2026): era `public.e_admin()`, que a 0258 derrubou; a árvore sintética só precisa de UMA função sem
  -- argumento que exista (a asserção é sobre a FORMA da árvore, não sobre a função) — `e_plataforma()`, que fica.
  v_f_sem := 'public.e_plataforma()'::regprocedure::oid;
  v_f_uid := 'auth.uid()'::regprocedure::oid;

  -- [laço-da-árvore:início]
  for v_arv in
    select n.nspname || '.' || c.relname || ' / ' || p.polname as chave, a.arvore, null::text as caso
      from pg_policy p
      join pg_class c on c.oid = p.polrelid
      join pg_namespace n on n.oid = c.relnamespace
      cross join lateral (values (p.polqual::text), (p.polwithcheck::text)) as a (arvore)
     where n.nspname in ('public', 'storage') and a.arvore is not null
    union all
    select '(árvore sintética ' || s.caso || ')', s.arvore, s.caso
      from (values
        ('r1-coluna', format(
           '{FUNCEXPR :funcid %s :funcretset false :funcformat 0 :args ({VAR :varno 1 :varlevelsup 0})}', v_f_linha)),
        ('r1-falso-icamento', format(
           '{SUBLINK :subLinkType 4 :subselect {QUERY :rtable <> :targetList ({TARGETENTRY :expr '
           '{FUNCEXPR :funcid %s :funcretset false :funcformat 0 :args ({VAR :varno 1 :varlevelsup 1})}})}}', v_f_linha)),
        ('r1-expressao', format(
           '{FUNCEXPR :funcid %s :funcretset false :funcformat 0 :args ({COERCEVIAIO :arg {OPEXPR :args '
           '({VAR :varno 1 :varlevelsup 0} {CONST :constvalue 4 [ 1 2 3 4 ]})}})}', v_f_linha)),
        ('cast-nao-e-funcao', format(
           '{FUNCEXPR :funcid %s :funcretset false :funcformat 1 :args ({VAR :varno 1 :varlevelsup 0})}', v_f_linha)),
        ('r2-solta', format(
           '{FUNCEXPR :funcid %s :funcretset false :funcformat 0 :args <>}', v_f_sem)),
        ('r2-embrulhada', format(
           '{SUBLINK :subLinkType 4 :subselect {QUERY :rtable <> :targetList ({TARGETENTRY :expr '
           '{FUNCEXPR :funcid %s :funcretset false :funcformat 0 :args <>}})}}', v_f_sem)),
        ('r3-le-tabela',
           '{SUBLINK :subLinkType 0 :subselect {QUERY :rtable ({RANGETBLENTRY :alias <> :eref {ALIAS '
           ':aliasname m :colnames ("a" "b\\ c")} :rtekind 0 :relid 1259}) :targetList <>}}'),
        ('r3-correlacionado',
           '{SUBLINK :subLinkType 0 :subselect {QUERY :rtable <> :jointree {FROMEXPR :fromlist <> :quals '
           '{OPEXPR :args ({VAR :varno 1 :varlevelsup 1} {CONST :constvalue 4 [ 0 0 0 0 ]})}} :targetList <>}}'),
        ('setof-array', format(
           '{SCALARARRAYOPEXPR :args ({VAR :varno 1 :varlevelsup 0} {SUBLINK :subLinkType 6 :subselect {QUERY '
           ':targetList ({TARGETENTRY :expr {FUNCEXPR :funcid %s :funcretset false :funcformat 0 :args <>}})}})}', v_f_uid)),
        ('forma-alvo', format(
           '{SCALARARRAYOPEXPR :args ({VAR :varno 1 :varlevelsup 0} {SUBLINK :subLinkType 6 :subselect {QUERY '
           ':targetList ({TARGETENTRY :expr {FUNCEXPR :funcid %s :funcretset true :funcformat 0 :args <>}})}})}', v_f_uid)),
        ('pares', format(
           '{SUBLINK :subLinkType 2 :testexpr {BOOLEXPR :args ({OPEXPR :args ({VAR :varno 1 :varlevelsup 0} '
           '{PARAM :paramkind 2})})} :subselect {QUERY :rtable ({RANGETBLENTRY :rtekind 3 :functions '
           '({RANGETBLFUNCTION :funcexpr {FUNCEXPR :funcid %s :funcretset true :funcformat 0 :args <>}})}) '
           ':targetList ({TARGETENTRY :expr {VAR :varno 1 :varlevelsup 0}})}}', v_f_uid)),
        ('no-desconhecido', '{XMLEXPR :op 0 :args <>}')
      ) as s (caso, arvore)
  loop
    if v_arv.caso is not null then
      v_casos := v_casos + 1;
    else
      v_arvores := v_arvores + 1;
    end if;
    v_tipos := '{}'; v_func := '{}'; v_real := '{}'; v_retset := '{}'; v_alvoarr := '{}';
    v_linha := '{}'; v_num1 := '{}'; v_num2 := '{}'; v_prof := 0; v_campo := null;
    -- um token por casamento: [1] abre nó · [2] fecha nó · [3] nome de campo · [4] valor
    for v_m in
      select t.m
        from regexp_matches(v_arv.arvore,
               '(\{[A-Z_]+)|(\})|(:[A-Za-z_]+)|("(?:[^"\\]|\\.)*"|(?:[^\s{}()\[\]"\\]|\\.)+)', 'g')
             with ordinality as t (m, i)
       order by t.i
    loop
      v_topo := coalesce(array_length(v_tipos, 1), 0);
      if v_m[1] is not null then
        -- abre nó
        v_tok := ltrim(v_m[1], '{');
        if v_arv.caso is null then
          v_nos := v_nos + 1;
        end if;
        if not (v_tok = any (k_nos_conhecidos)) then
          if v_arv.caso is null then
            v_desc := v_desc || (v_arv.chave || ' / ' || v_tok);
          else
            v_obtida := v_obtida || (v_arv.caso || ':desconhecido');
          end if;
        end if;
        v_alvoarr := v_alvoarr || (v_tok = 'FUNCEXPR' and v_topo >= 3
                                   and v_tipos[v_topo] = 'TARGETENTRY'
                                   and v_tipos[v_topo - 1] = 'QUERY'
                                   and v_tipos[v_topo - 2] = 'SUBLINK'
                                   and v_num1[v_topo - 2] = 6);
        v_tipos := v_tipos || v_tok;
        v_func := v_func || 0::bigint;
        v_real := v_real || false;
        v_retset := v_retset || false;
        v_linha := v_linha || false;
        v_num1 := v_num1 || null::bigint;
        v_num2 := v_num2 || null::bigint;
        if v_tok = 'QUERY' then
          v_prof := v_prof + 1;
        end if;
      elsif v_m[2] is not null then
        -- fecha nó: é aqui que cada regra decide
        if v_topo = 0 then
          raise exception 'F59: árvore desbalanceada em %', v_arv.chave;
        end if;
        if v_tipos[v_topo] = 'VAR' and v_num1[v_topo] = 1 and v_num2[v_topo] = v_prof then
          -- dado da LINHA: toda função ancestral o recebe (R1); sem função dentro do
          -- sub-select mais interno, o sub-select olha a linha (R3)
          v_dentro := true;
          v_achou := false;
          for v_k in reverse (v_topo - 1) .. 1 loop
            if v_tipos[v_k] = 'QUERY' then
              v_dentro := false;
            elsif v_tipos[v_k] = 'FUNCEXPR' and v_real[v_k] then
              v_linha[v_k] := true;
              v_achou := v_achou or v_dentro;
            end if;
          end loop;
          if v_prof > 0 and not v_achou then
            if v_arv.caso is null then
              v_r3b := v_r3b || (v_arv.chave || ' / sub-select');
            else
              v_obtida := v_obtida || (v_arv.caso || ':r3b');
            end if;
          end if;
        elsif v_tipos[v_topo] = 'FUNCEXPR' and v_real[v_topo] then
          if v_arv.caso is null then
            v_chamadas := v_chamadas + 1;
            if v_linha[v_topo] then
              v_r1 := v_r1 || (v_arv.chave || ' / ' || (select pr.proname from pg_proc pr where pr.oid = v_func[v_topo]));
            elsif v_prof = 0 then
              v_r2 := v_r2 || (v_arv.chave || ' / ' || (select pr.proname from pg_proc pr where pr.oid = v_func[v_topo]));
            end if;
            if v_alvoarr[v_topo] and not v_retset[v_topo] then
              v_setof := v_setof || (v_arv.chave || ' / ' || (select pr.proname from pg_proc pr where pr.oid = v_func[v_topo]));
            end if;
          else
            if v_linha[v_topo] then
              v_obtida := v_obtida || (v_arv.caso || ':r1');
            elsif v_prof = 0 then
              v_obtida := v_obtida || (v_arv.caso || ':r2');
            end if;
            if v_alvoarr[v_topo] and not v_retset[v_topo] then
              v_obtida := v_obtida || (v_arv.caso || ':setof');
            end if;
          end if;
        elsif v_tipos[v_topo] = 'RANGETBLENTRY' and v_num1[v_topo] = 0 then
          if v_arv.caso is null then
            v_r3a := v_r3a || (v_arv.chave || ' / sub-select');
          else
            v_obtida := v_obtida || (v_arv.caso || ':r3a');
          end if;
        elsif v_tipos[v_topo] = 'QUERY' then
          v_prof := v_prof - 1;
        end if;
        v_tipos := v_tipos[1:v_topo - 1];
        v_func := v_func[1:v_topo - 1];
        v_real := v_real[1:v_topo - 1];
        v_retset := v_retset[1:v_topo - 1];
        v_alvoarr := v_alvoarr[1:v_topo - 1];
        v_linha := v_linha[1:v_topo - 1];
        v_num1 := v_num1[1:v_topo - 1];
        v_num2 := v_num2[1:v_topo - 1];
      elsif v_m[3] is not null then
        v_campo := v_m[3];
      else
        -- valor do campo anterior: só os que as regras usam
        v_tok := v_m[4];
        if v_campo is not null and v_topo > 0 then
          case v_tipos[v_topo]
            when 'VAR' then
              if v_campo = ':varno' then v_num1[v_topo] := v_tok::bigint;
              elsif v_campo = ':varlevelsup' then v_num2[v_topo] := v_tok::bigint;
              end if;
            when 'FUNCEXPR' then
              if v_campo = ':funcid' then v_func[v_topo] := v_tok::bigint;
              elsif v_campo = ':funcretset' then v_retset[v_topo] := (v_tok = 'true');
              elsif v_campo = ':funcformat' then v_real[v_topo] := v_tok in ('0', '3');
              end if;
            when 'SUBLINK' then
              if v_campo = ':subLinkType' then v_num1[v_topo] := v_tok::bigint;
              end if;
            when 'RANGETBLENTRY' then
              if v_campo = ':rtekind' then v_num1[v_topo] := v_tok::bigint;
              elsif v_campo = ':relid' then v_num2[v_topo] := v_tok::bigint;
              end if;
            else
              null;
          end case;
        end if;
        v_campo := null;
      end if;
    end loop;
    if coalesce(array_length(v_tipos, 1), 0) <> 0 then
      raise exception 'F59: árvore desbalanceada (sobrou pilha) em %', v_arv.chave;
    end if;
  end loop;
  -- [laço-da-árvore:fim]

  -- ---------------------------------------------------------------
  -- 10c — FALHA FECHADA: nenhum tipo de nó que o analisador não conhece.
  --     Um nó novo numa árvore de policy é um predicado que as regras abaixo não
  --     sabem julgar — reprovar é o que impede de passar por não ser entendido.
  -- ---------------------------------------------------------------
  select count(distinct x), coalesce(string_agg(distinct x, ', '), '')
    into v_cnt, v_lista
    from unnest(v_desc) as x;
  if pg_temp.assert_zero_de(
       '10c toda árvore de policy tem só nós que o analisador da doutrina lê' ||
       case when v_cnt > 0 then ' — nó desconhecido: ' || v_lista else '' end,
       v_cnt, v_nos::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 10d — A GUARDA DO PRÓPRIO ANALISADOR: as árvores sintéticas produzem EXATAMENTE
  --     os achados esperados, nos dois sentidos. Sem ela, um laço quebrado deixaria
  --     11a–14 verdes por vazio — o mesmo papel do "o casador sabe reprovar" das
  --     travas de mesa.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(d, ', ' order by d), '')
    into v_cnt, v_lista
    from (
      select 'não reprovou ' || e as d
        from unnest(k_guarda_esperada) as e
       where not (e = any (v_obtida))
      union all
      select distinct 'reprovou a mais ' || o
        from unnest(v_obtida) as o
       where not (o = any (k_guarda_esperada))
    ) as diferencas;
  -- o universo: os achados esperados mais até seis achados por árvore sintética quebrada
  if pg_temp.assert_zero_de(
       '10d o analisador de árvore sabe reprovar (' || v_casos || ' árvores sintéticas)' ||
       case when v_cnt > 0 then ' — ' || v_lista else '' end,
       v_cnt, (array_length(k_guarda_esperada, 1) + 6 * v_casos)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 11a — R1: nenhuma função recebe dado da LINHA fora de `k_excecoes_predicado`.
  --     É esta que barra `using (public.e_membro(empresa_id))` na F66 — e o falso
  --     içamento `(select public.e_membro(empresa_id))`, que é a mesma coisa por linha.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(o.chave, ', ' order by o.chave), '')
    into v_cnt, v_lista
    from (select distinct x as chave from unnest(v_r1) x) as o
   where not (o.chave = any (k_excecoes_predicado));
  if pg_temp.assert_zero_de(
       '11a R1 nenhuma função recebe dado da linha fora da lista de exceções' ||
       case when v_cnt > 0 then ' — por linha (use col = any (array (select public.<fn>())) ou declare com motivo e destino): ' || v_lista else '' end,
       v_cnt, v_chamadas::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 11b — A CATRACA: toda exceção declarada ainda descreve uma ocorrência VIVA
  --     (R1 ou R3). Quem conserta a policy tira a linha; exceção não sobrevive ao
  --     motivo que a criou.
  -- ---------------------------------------------------------------
  v_vivas := array(
    select distinct x from unnest(v_r1 || v_r3a || v_r3b) x
  );
  if array_length(k_excecoes_predicado, 1) is null then
    v_ok := v_ok + 1;
    raise notice '✓ 11b a catraca da doutrina (lista de exceções vazia — nada a conferir)';
  else
    select count(*), coalesce(string_agg(e.chave, ', ' order by e.chave), '')
      into v_cnt, v_lista
      from unnest(k_excecoes_predicado) as e (chave)
     where not (e.chave = any (v_vivas));
    if pg_temp.assert_zero_de(
         '11b toda exceção da doutrina ainda descreve uma ocorrência viva' ||
         case when v_cnt > 0 then ' — sem ocorrência (tire a linha de k_excecoes_predicado): ' || v_lista else '' end,
         v_cnt, array_length(k_excecoes_predicado, 1)::bigint) then
      v_ok := v_ok + 1;
    else
      v_falhas := v_falhas + 1;
    end if;
  end if;

  -- ---------------------------------------------------------------
  -- 12 — R2: função que não recebe dado da linha só dentro de `(select …)`.
  --     Solta — `public.e_admin()`, ou `empresa_id = any (public.empresas_do_membro())`
  --     sem o `array (select …)`, o caso da 0103 que a 0107 consertou —, ela roda por
  --     linha. Sem exceção: não há motivo legítimo para uma função constante por linha.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(o.chave, ', ' order by o.chave), '')
    into v_cnt, v_lista
    from (select distinct x as chave from unnest(v_r2) x) as o;
  if pg_temp.assert_zero_de(
       '12 R2 nenhuma função sem dado da linha fora de (select …)' ||
       case when v_cnt > 0 then ' — solta(s): ' || v_lista else '' end,
       v_cnt, v_chamadas::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 13a/13b — R3: sub-select não lê tabela nem view (a leitura mora DENTRO da função
  --     de conjunto) e não olha a linha fora de argumento de função (a "junta com a
  --     linha" que a documentação da Supabase manda reescrever).
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(o.chave, ', ' order by o.chave), '')
    into v_cnt, v_lista
    from (select distinct x as chave from unnest(v_r3a) x) as o
   where not (o.chave = any (k_excecoes_predicado));
  if pg_temp.assert_zero_de(
       '13a R3 nenhum sub-select de policy lê tabela ou view' ||
       case when v_cnt > 0 then ' — lê relação: ' || v_lista else '' end,
       v_cnt, v_arvores::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  select count(*), coalesce(string_agg(o.chave, ', ' order by o.chave), '')
    into v_cnt, v_lista
    from (select distinct x as chave from unnest(v_r3b) x) as o
   where not (o.chave = any (k_excecoes_predicado));
  if pg_temp.assert_zero_de(
       '13b R3 nenhum sub-select de policy olha a linha fora de argumento de função' ||
       case when v_cnt > 0 then ' — correlacionado: ' || v_lista else '' end,
       v_cnt, v_arvores::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 14 — R-SETOF: o alvo de `array (select public.<fn>())` devolve CONJUNTO.
  --     Com `→ uuid[]`, `array (select …)` monta um array de uma dimensão a mais e
  --     ERRA no conjunto vazio (`cannot accumulate empty arrays`) e no NULL — a
  --     leitura de todo membro sem empresa cairia com erro em vez de devolver vazio.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(o.chave, ', ' order by o.chave), '')
    into v_cnt, v_lista
    from (select distinct x as chave from unnest(v_setof) x) as o;
  if pg_temp.assert_zero_de(
       '14 alvo de array (select …) em policy é função que devolve conjunto' ||
       case when v_cnt > 0 then ' — não é setof: ' || v_lista else '' end,
       v_cnt, v_chamadas::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ===============================================================
  -- BLOCO 5 — A CHAVE DE RECORTE NO ACERVO, LOTE 1 (F63, 23/09/2026) — E NO LOTE 2 (F64, 15d a 15j)
  -- ===============================================================
  -- A F63 põe `empresa_id uuid not null default public.empresa_legada() references
  -- public.empresas (id)` nas oito tabelas de `k_lote1` (0160, 0161) — SEM update de backfill: o
  -- default não-volátil do PG 11+ preenche as linhas que já existem pelo catálogo. Este bloco é a
  -- trava que reprova a volta, e é por catálogo, sem ler uma linha:
  --   15a — `k_lote1` ⊆ `k_negocio`: a lista das oito sai da tabela-verdade de negócio.
  --   15b — cada tabela de `k_lote1` tem a coluna VISÍVEL, `uuid`, `not null`, FK VALIDADA para
  --         `public.empresas (id)` sobre ela sozinha, e default que é SÓ a chamada de
  --         `public.empresa_legada()` — conferido pelo `pg_depend` (a dependência do default
  --         na função), não pelo texto de `pg_get_expr`, que qualifica o nome conforme o
  --         `search_path`; e nenhuma com `force row level security`. O ✗ nomeia cada tabela e
  --         cada defeito. (Antes das migrations da F63 ela reprova pelos oito nomes — é a trava
  --         que nasceu vermelha, `docs/f63-evidencias/B-travas/`.)
  --   15c — DERIVADA DO CATÁLOGO: toda tabela de `k_negocio` que TEM a coluna obedece à mesma
  --         forma, esteja ou não em `k_lote1` (hoje `filiais`, desde a F62).
  -- As tabelas de `k_negocio` ainda SEM a coluna saíam num aviso de pendência nomeada da F64 —
  -- sem reprovar: eram as sete da ficha F64 e as quatro do vocabulário do import (fato 18). Desde a
  -- F64 (23/09/2026) o aviso é a asserção 15f, que REPROVA — e o lote 2 tem as suas (15d a 15j).
  -- O DEFAULT FICOU ATÉ A F67C (decisão do Johnny, 23/09/2026; a divisão 12/11-2 levou o fim do default da F67 para a
  -- F67C): até ali 15b EXIGIA o default `public.empresa_legada()`. A F67C (16/11/2026) a INVERTEU no commit da contração
  -- (0205): 15b e 15c exigem a AUSÊNCIA do default — o resto da forma (a coluna visível, `uuid`, `not null`, FK validada,
  -- sem force) continua exigido. A derivada 15l (abaixo) reprova default em QUALQUER `empresa_id` de `public`.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(nome, ', ' order by nome), '')
    into v_cnt, v_lista
    from unnest(k_lote1) as nome
   where not (nome = any (k_negocio));
  if pg_temp.assert_zero_de(
       '15a todo nome do lote 1 (k_lote1) é tabela de NEGÓCIO (k_negocio)' ||
       case when v_cnt > 0 then ' — fora de k_negocio: ' || v_lista else '' end,
       v_cnt, array_length(k_lote1, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- Uma leitura só: o lote 1 inteiro MAIS toda tabela de negócio que já tem a coluna.
  with alvo as (
    select nome as tabela, to_regclass('public.' || nome) as rel, nome = any (k_lote1) as no_lote
      from unnest(k_negocio || k_lote1) as nome
     group by nome
  ), col as (
    select a.tabela, a.rel, a.no_lote, att.attnum, att.atttypid, att.attnotnull,
           (select d.oid from pg_attrdef d where d.adrelid = a.rel and d.adnum = att.attnum) as def_oid,
           (select pg_get_expr(d.adbin, d.adrelid) from pg_attrdef d where d.adrelid = a.rel and d.adnum = att.attnum) as def_txt
      from alvo a
      left join pg_attribute att on att.attrelid = a.rel and att.attname = 'empresa_id' and not att.attisdropped
     where a.no_lote or att.attnum is not null
  )
  select coalesce(array_agg(c.tabela order by c.tabela), '{}'),
         coalesce(array_agg(concat_ws(', ',
           case when c.rel is null then 'a tabela não existe' end,
           case when c.rel is not null and c.attnum is null then 'sem a coluna empresa_id' end,
           case when c.attnum is not null and c.atttypid <> 'uuid'::regtype then 'empresa_id não é uuid' end,
           case when c.attnum is not null and not c.attnotnull then 'empresa_id aceita null' end,
           case when c.attnum is not null and not exists (
                  select 1 from pg_constraint k
                   where k.conrelid = c.rel and k.contype = 'f' and k.convalidated
                     and k.confrelid = 'public.empresas'::regclass and k.conkey = array[c.attnum])
                then 'sem FK VALIDADA para public.empresas (id)' end,
           -- F67C (0205/0207): INVERTIDA — a coluna NÃO tem default (a escrita diz a empresa); qualquer default reprova
           case when c.attnum is not null and c.def_oid is not null
                then 'tem default (' || coalesce(c.def_txt, '?') || ') — desde a F67C a escrita diz a empresa' end,
           case when c.rel is not null and (select k.relforcerowsecurity from pg_class k where k.oid = c.rel)
                then 'force row level security' end
         ) order by c.tabela), '{}'),
         coalesce(array_agg(c.no_lote order by c.tabela), '{}')
    into v_l1_tab, v_l1_def, v_l1_lote
    from col c;

  select count(*) filter (where d <> ''),
         coalesce(string_agg(t || ' (' || d || ')', '; ' order by t) filter (where d <> ''), '')
    into v_cnt, v_lista
    from unnest(v_l1_tab, v_l1_def, v_l1_lote) as x(t, d, l)
   where l;
  if pg_temp.assert_zero_de(
       '15b as oito do lote 1 têm empresa_id uuid not null, FK validada para empresas e SEM default (sem force) — F67C' ||
       case when v_cnt > 0 then ' — fora da forma: ' || v_lista else '' end,
       v_cnt, array_length(k_lote1, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  select count(*), count(*) filter (where d <> ''),
         coalesce(string_agg(t || ' (' || d || ')', '; ' order by t) filter (where d <> ''), '')
    into v_univ, v_cnt, v_lista
    from unnest(v_l1_tab, v_l1_def, v_l1_lote) as x(t, d, l)
   where not l;
  if pg_temp.assert_zero_de(
       '15c toda tabela de negócio que TEM empresa_id (lida do catálogo) está na mesma forma (sem default, F67C)' ||
       case when v_cnt > 0 then ' — fora da forma: ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- BLOCO 5 (cont.) — O LOTE 2 (F64, 23/09/2026)
  -- ---------------------------------------------------------------
  -- A F64 põe a MESMA coluna, na MESMA forma, nas onze de `k_lote2` (0162, 0163) — sem update de
  -- backfill (e aqui nenhum gatilho barraria o update ingênuo: fato 7 da ordem; a prova de que não
  -- houve é o `xmin`, docs/f64-evidencias/impressao-vocabulario.sql). As asserções 15a/15b/15c
  -- acima ficam como a F63 as escreveu (o injetor as derruba pelo rótulo); o lote 2 ganha as suas:
  --   15d — `k_lote2` ⊆ `k_negocio`, disjunto de `k_lote1`, e os dois lotes com `filiais` são
  --         `k_negocio` INTEIRO (tabela de negócio nova sem lote reprova aqui);
  --   15e — cada uma das onze na forma de 15b (a coluna visível, `uuid`, `not null`, FK VALIDADA
  --         para `empresas (id)`, default que é SÓ `public.empresa_legada()` pelo `pg_depend`, sem
  --         force). O ✗ nomeia a tabela e o defeito. (Antes da 0162/0163 reprova pelos onze nomes —
  --         a trava que nasceu vermelha, docs/f64-evidencias/B-travas/.)
  --   15f — A PENDÊNCIA QUE ERA AVISO AGORA REPROVA: nenhuma tabela de `k_negocio` sem `empresa_id`.
  --         As que não levam a chave são as de `k_infra`, nomeadas e com o motivo escrito, e a
  --         asserção 1a já reprova tabela não classificada.
  --   15g/15h/15i — NINGUÉM LÊ `empresa_id` DO LOTE 2 ANTES DA F66 (decisão 7), pelo catálogo: a
  --         policy das onze não cita a coluna; a função de `public` que toca uma das DEZENOVE (os
  --         dois lotes — a régua da decisão 7 vale para as dezenove, como na trava de disco) não a
  --         lê, fora das exceções nominais de `k_leitura_integridade` — e NELAS, só no COMANDO que
  --         toca `k_tabelas_leitura_kit`, com a origem de cada `x.empresa_id` PROVADA no próprio
  --         comando (`_asserts.sql`); a view, idem. O corpo é lido pelo LÉXICO (`pg_temp.sql_so_codigo`:
  --         sem comentário, sem texto, sem dollar-quote — o `prosrc` guarda os comentários, e
  --         `apagar_usuario`, 0158, cita `eventos_admin` num comentário e lê `membros.empresa_id`,
  --         o que não é leitura do lote 2);
  --   15j — cada exceção nominal de `k_leitura_integridade` é uma função que EXISTE (a lista não
  --         guarda fantasma; antes da 0164 reprova por `kit_motivo_da_empresa`).
  -- O DEFAULT FICOU ATÉ A F67C (decisão 1 do Johnny, 23/09/2026): até ali 15e EXIGIA o default; a F67C (16/11/2026) a
  -- INVERTEU no commit da contração do lote 2 (0206) — 15e exige a AUSÊNCIA, como a 15b.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(x, '; ' order by x), '')
    into v_cnt, v_lista
    from (
      select nome || ' (do lote 2, fora de k_negocio)' as x from unnest(k_lote2) as nome where not (nome = any (k_negocio))
      union all
      select nome || ' (nos dois lotes)' from unnest(k_lote2) as nome where nome = any (k_lote1)
      union all
      select nome || ' (de negócio, sem lote)' from unnest(k_negocio) as nome
       where not (nome = any (k_lote1 || k_lote2 || array['filiais']))
    ) s;
  if pg_temp.assert_zero_de(
       '15d o lote 2 (k_lote2) é de NEGÓCIO, disjunto do lote 1, e os dois lotes com filiais são k_negocio inteiro' ||
       case when v_cnt > 0 then ' — ' || v_lista else '' end,
       v_cnt, (array_length(k_lote2, 1) + array_length(k_negocio, 1))::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  with alvo as (
    select nome as tabela, to_regclass('public.' || nome) as rel
      from unnest(k_lote2) as nome
  ), col as (
    select a.tabela, a.rel, att.attnum, att.atttypid, att.attnotnull,
           (select d.oid from pg_attrdef d where d.adrelid = a.rel and d.adnum = att.attnum) as def_oid,
           (select pg_get_expr(d.adbin, d.adrelid) from pg_attrdef d where d.adrelid = a.rel and d.adnum = att.attnum) as def_txt
      from alvo a
      left join pg_attribute att on att.attrelid = a.rel and att.attname = 'empresa_id' and not att.attisdropped
  )
  select coalesce(array_agg(c.tabela order by c.tabela), '{}'),
         coalesce(array_agg(concat_ws(', ',
           case when c.rel is null then 'a tabela não existe' end,
           case when c.rel is not null and c.attnum is null then 'sem a coluna empresa_id' end,
           case when c.attnum is not null and c.atttypid <> 'uuid'::regtype then 'empresa_id não é uuid' end,
           case when c.attnum is not null and not c.attnotnull then 'empresa_id aceita null' end,
           case when c.attnum is not null and not exists (
                  select 1 from pg_constraint k
                   where k.conrelid = c.rel and k.contype = 'f' and k.convalidated
                     and k.confrelid = 'public.empresas'::regclass and k.conkey = array[c.attnum])
                then 'sem FK VALIDADA para public.empresas (id)' end,
           -- F67C (0206): INVERTIDA — a coluna NÃO tem default (a escrita diz a empresa); qualquer default reprova
           case when c.attnum is not null and c.def_oid is not null
                then 'tem default (' || coalesce(c.def_txt, '?') || ') — desde a F67C a escrita diz a empresa' end,
           case when c.rel is not null and (select k.relforcerowsecurity from pg_class k where k.oid = c.rel)
                then 'force row level security' end
         ) order by c.tabela), '{}')
    into v_l2_tab, v_l2_def
    from col c;

  select count(*) filter (where d <> ''),
         coalesce(string_agg(t || ' (' || d || ')', '; ' order by t) filter (where d <> ''), '')
    into v_cnt, v_lista
    from unnest(v_l2_tab, v_l2_def) as x(t, d);
  if pg_temp.assert_zero_de(
       '15e as onze do lote 2 têm empresa_id uuid not null, FK validada para empresas e SEM default (sem force) — F67C' ||
       case when v_cnt > 0 then ' — fora da forma: ' || v_lista else '' end,
       v_cnt, array_length(k_lote2, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  select count(*), coalesce(string_agg(nome, ', ' order by nome), '')
    into v_cnt, v_lista
    from unnest(k_negocio) as nome
   where not exists (select 1 from pg_attribute a
                      where a.attrelid = to_regclass('public.' || nome) and a.attname = 'empresa_id' and not a.attisdropped);
  if pg_temp.assert_zero_de(
       '15f toda tabela de NEGÓCIO tem empresa_id (a pendência da F64 reprova; a infra fica em k_infra, com o motivo)' ||
       case when v_cnt > 0 then ' — sem a coluna: ' || v_lista else '' end,
       v_cnt, array_length(k_negocio, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- 15g — APOSENTADA NA F66 (24/09/2026), e de propósito. Ela dizia "nenhuma policy das onze do lote 2 cita
  -- empresa_id (o recorte é da F66)" — e a F66 é exatamente a fase que faz o contrário. A verdade nova (toda policy de
  -- tabela com a coluna TEM de citá-la, no termo e com a função da classe) é a 16a do bloco 6, derivada do catálogo, e
  -- vale para as vinte e uma tabelas com a coluna, não só para as onze: duas fontes para o mesmo fato é como um gate
  -- morre (decisão 5 do PLAN-F66). O rótulo 15g não volta a ser usado.

  -- 15h — as funções de `public` que tocam uma das DEZENOVE (os dois lotes) não leem empresa_id —
  -- pelo predicado ÚNICO `pg_temp.leitura_de_empresa_do_lote` (`_asserts.sql`): o CÓDIGO do corpo
  -- pelo léxico do Postgres (sem comentário, sem texto, sem dollar-quote); fora das exceções
  -- nominais a função inteira reprova; NAS exceções, a leitura tem de ser PROVADAMENTE do kit, por
  -- comando (revisão adversarial da F64, duas rodadas). Os dois lotes, e não só o 2: a régua da
  -- decisão 7 vale para as dezenove, e o bloco 6 de `empresa_no_acervo.sql` (F63) isenta o núcleo
  -- pelo NOME inteiro — aqui ele responde por comando também nas oito. Universo: as funções cujo
  -- corpo cita uma das dezenove.
  -- F65: pelo despachante (as três exceções da F65 com as tabelas DELAS), e o universo conta também a função que é
  -- GATILHO numa das dezenove (ela lê a linha por `new`/`old` sem citar a tabela — o furo que a F65 fechou).
  with f as (
    select p.proname,
           p.prosrc ~* ('\m(' || array_to_string(k_lote1 || k_lote2, '|') || ')\M')
             or exists (select 1 from pg_trigger t join pg_class c on c.oid = t.tgrelid
                         where t.tgfoid = p.oid and not t.tgisinternal and c.relname::text = any (k_lote1 || k_lote2)) as toca,
           pg_temp.leitura_de_empresa(p.proname, p.prosrc, k_lote1 || k_lote2, k_leitura_integridade, k_tabelas_leitura_kit,
                                      k_leitura_tenant) as le
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
  )
  select count(*) filter (where f.toca),
         count(*) filter (where f.le is not null),
         coalesce(string_agg(f.le, '; ' order by f.proname) filter (where f.le is not null), '')
    into v_univ, v_cnt, v_lista
    from f;
  if pg_temp.assert_zero_de(
       '15h nenhuma função de public lê empresa_id junto de uma das dezenove dos lotes 1 e 2 (nas exceções nominais de k_leitura_integridade, só a leitura provada do kit, por comando)' ||
       case when v_cnt > 0 then ' — lê: ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- 15i — nenhuma view de `public` lê empresa_id junto de uma das onze (universo: todas as views de
  -- `public` — nenhuma é construída sobre as onze no dia da F64, e universo vazio seria tautologia).
  select count(*),
         count(*) filter (where v.definition ~ ('\m(' || array_to_string(k_lote2, '|') || ')\M')
                            and v.definition ~ '\mempresa_id\M'),
         coalesce(string_agg(v.viewname, ', ')
                    filter (where v.definition ~ ('\m(' || array_to_string(k_lote2, '|') || ')\M')
                              and v.definition ~ '\mempresa_id\M'), '')
    into v_univ, v_cnt, v_lista
    from pg_views v
   where v.schemaname = 'public';
  if pg_temp.assert_zero_de(
       '15i nenhuma view de public lê empresa_id junto de uma das onze do lote 2' ||
       case when v_cnt > 0 then ' — lê: ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  select count(*), coalesce(string_agg(nome, ', ' order by nome), '')
    into v_cnt, v_lista
    from unnest(k_leitura_integridade) as nome
   where not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                      where n.nspname = 'public' and p.proname = nome);
  if pg_temp.assert_zero_de(
       '15j toda exceção nominal de leitura (k_leitura_integridade) é uma função que existe' ||
       case when v_cnt > 0 then ' — não existe: ' || v_lista else '' end,
       v_cnt, array_length(k_leitura_integridade, 1)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- 15k — F65: toda exceção de `k_leitura_tenant` é uma função que EXISTE e que LÊ `empresa_id` (a lista não guarda
  --        fantasma — o predicado SEM a exceção a acusaria), não é também exceção do kit, e as tabelas de
  --        `guarda_empresa` são exatamente as de `k_negocio` (onde ela é gatilho). Antes da 0173 reprova pelas duas
  --        funções que ainda não existem e pela diagonal que ainda não lê a coluna.
  select count(*), coalesce(string_agg(x, '; ' order by x), '')
    into v_cnt, v_lista
    from (
      select split_part(e, ':', 1) || ' (não existe)' as x
        from unnest(k_leitura_tenant) as e
       where not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                          where n.nspname = 'public' and p.proname = split_part(e, ':', 1))
      union all
      select split_part(e, ':', 1) || ' (não lê empresa_id — exceção fantasma)'
        from unnest(k_leitura_tenant) as e
       where exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                      where n.nspname = 'public' and p.proname = split_part(e, ':', 1))
         and not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                          where n.nspname = 'public' and p.proname = split_part(e, ':', 1)
                            and pg_temp.leitura_de_empresa_do_lote(p.proname, p.prosrc, k_lote1 || k_lote2, array[]::text[], array[]::text[]) is not null)
      union all
      select split_part(e, ':', 1) || ' (também é exceção do kit)'
        from unnest(k_leitura_tenant) as e where split_part(e, ':', 1) = any (k_leitura_integridade)
      union all
      select 'guarda_empresa (as tabelas não são as de k_negocio)'
       where (select array_agg(t order by t) from unnest(string_to_array(
                (select split_part(e, ':', 2) from unnest(k_leitura_tenant) as e where split_part(e, ':', 1) = 'guarda_empresa'), ',')) as t)
             is distinct from (select array_agg(t order by t) from unnest(k_negocio) as t)
    ) s;
  if pg_temp.assert_zero_de(
       '15k toda exceção de leitura da F65 (k_leitura_tenant) é uma função que existe e LÊ empresa_id, fora das do kit; a guarda cobre as 20 de negócio' ||
       case when v_cnt > 0 then ' — ' || v_lista else '' end,
       v_cnt, array_length(k_leitura_tenant, 1)::bigint + 1) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- BLOCO 5 (cont.) — O FIM DO DEFAULT: TODA ESCRITA DIZ A EMPRESA (F67C, 16/11/2026 — docs/PLAN-F67C.md §4, decisão 7)
  -- ---------------------------------------------------------------
  -- Até a F67C as 20 colunas `empresa_id` tinham `default public.empresa_legada()`: a linha que alguém criava sem dizer a
  -- empresa nascia DA WAP por omissão — com duas empresas, o defeito mais silencioso possível (um item, um motivo, uma
  -- linha da trilha de Auditoria criados pela B nasceriam da WAP sem erro nenhum). A F67C faz toda escrita dizer a empresa
  -- (a expansão) e só então tira o default (a contração). Duas asserções, DERIVADAS DO CATÁLOGO, sem lista de exceção:
  --   15l — NENHUMA coluna `empresa_id` de tabela de `public` tem default — as 20 de negócio e qualquer tabela futura
  --         (uma tabela nova que nascer com `empresa_id … default <qualquer coisa>` reprova aqui pelo nome). Universo:
  --         toda coluna `empresa_id` de tabela de `public` (22 no dia da F67C: as 20 + `membros` + `operador_filiais`).
  --         Nasce VERMELHA pelos 20 nomes, e fica verde com a contração (0205–0207).
  --   15m — todo INSERT numa das 20 de `k_negocio`, no corpo de qualquer função de `public`, TEM lista de colunas e
  --         `empresa_id` nela. O corpo é lido pelo LÉXICO (`pg_temp.sql_so_codigo`: sem comentário, sem texto); nas
  --         funções que usam `execute` (SQL dinâmico), o TEXTO inteiro também é varrido — um `execute 'insert into
  --         public.x (a) …'` sem a coluna acusa. Universo: os INSERTs achados (contados — uma varredura que não achasse
  --         nenhum passaria verde sem olhar nada). Nasce VERMELHA pelas 18 funções do PLAN-F67C §2.1, e fica verde com a
  --         expansão (0200–0204). A metade de DISCO é `src/lib/validators/escrita-com-empresa.test.ts`.
  -- (A LEITURA de `empresa_id` continua sob a 15h — escrever a coluna, desde a F67C, não é lê-la: `_asserts.sql`.)
  select count(*),
         count(*) filter (where d.adrelid is not null),
         coalesce(string_agg(c.relname || ' (default ' || pg_get_expr(d.adbin, d.adrelid) || ')', '; ' order by c.relname)
                    filter (where d.adrelid is not null), '')
    into v_univ, v_cnt, v_lista
    from pg_attribute a
    join pg_class c on c.oid = a.attrelid
    join pg_namespace n on n.oid = c.relnamespace
    left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
   where n.nspname = 'public' and c.relkind in ('r', 'p') and a.attname = 'empresa_id' and not a.attisdropped;
  if pg_temp.assert_zero_de(
       '15l nenhuma coluna empresa_id de tabela de public tem default (a escrita diz a empresa; derivada do catálogo, inclusive tabela futura)' ||
       case when v_cnt > 0 then ' — com default: ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  with f as (
    select p.proname, p.oid,
           lower(pg_temp.sql_so_codigo(p.prosrc)) as codigo,
           lower(p.prosrc) as cru
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind in ('f', 'p')
  ), alvo as (
    -- o código; nas funções com `execute`, o texto INTEIRO no lugar dele (os literais entram — o dinâmico não escapa;
    -- um texto só por função, para nenhum INSERT ser contado duas vezes)
    select f.proname, f.oid, case when f.codigo ~ '\mexecute\M' then f.cru else f.codigo end as texto from f
  ), ins as (
    select a.proname, a.oid, m.x[1] as tabela, m.x[2] as lista, m.ord
      from alvo a
      cross join lateral regexp_matches(a.texto,
             '\minsert\s+into\s+(?:only\s+)?(?:public\s*\.\s*)?(' || array_to_string(k_negocio, '|') || ')\M(?:\s+as\s+[a-z_][a-z0-9_]*)?\s*(\([^()]*\))?',
             'g') with ordinality as m(x, ord)
  )
  select count(*),
         count(*) filter (where i.lista is null or i.lista !~ '\mempresa_id\M'),
         coalesce(string_agg(i.oid::regprocedure::text || ': o INSERT em ' || i.tabela ||
                             case when i.lista is null then ' sem lista de colunas' else ' sem empresa_id' end,
                             '; ' order by i.oid::regprocedure::text, i.ord)
                    filter (where i.lista is null or i.lista !~ '\mempresa_id\M'), '')
    into v_univ, v_cnt, v_lista
    from ins i;
  if pg_temp.assert_zero_de(
       '15m todo INSERT numa das 20 de negócio no corpo de uma função de public tem lista de colunas e empresa_id nela' ||
       case when v_cnt > 0 then ' — sem a empresa: ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ===============================================================
  -- BLOCO 6 — O RECORTE DE EMPRESA NAS POLICIES (F66, 24/09/2026)
  --
  -- A F66 escreve o recorte de empresa nas policies de `public`, EM CONJUNÇÃO com o piso de então (a F72 apagou o piso
  -- `papel_atual` das 19 de leitura: o recorte ficou sozinho nelas), na forma içada da
  -- doutrina: `empresa_id = any (array (select public.<fn>()))`, com a <fn> da CLASSE da policy (`k_recorte_classe`).
  -- A escrita por unidade passa à forma de PARES sobre `unidades_de_escrita()` (`k_recorte_unidade`). Este bloco é a
  -- trava que reprova a volta — e reprova, derivada do CATÁLOGO, a policy de tabela com a coluna que:
  --   16a — não cita o termo canônico da classe em cada árvore (USING quando tem, WITH CHECK quando tem), na
  --         CONJUNÇÃO de cima (um `or` com o termo dentro não conta), ou o cita com a função errada, ou não tem classe;
  --   16b — (a tabela-verdade) cita função que não existe;
  --   16c — é de escrita por unidade e não tem os pares em toda árvore — ou tem pares sem estar declarada;
  --   16d — (qualquer policy de public e storage) ainda chama `pode_escrever_filial`, pela dependência no catálogo;
  --   16e — está em tabela SEM a coluna e não é exceção nominal (`k_recorte_excecoes`) — nos dois sentidos;
  --   16f — (qualquer policy de public e storage) não é `to authenticated` (R-ACC-72, item 2);
  --   16g — a guarda do próprio analisador: árvores sintéticas produzem EXATAMENTE os achados esperados.
  --
  -- ⚠ A ÁRVORE, NÃO O TEXTO. O laço abaixo lê `pg_policy.polqual`/`polwithcheck` com a mesma tokenização do bloco 4 e
  -- monta, de baixo para cima, uma ASSINATURA de cada nó — o tipo, os campos que decidem (`opno`, `useOr`, `varattno`,
  -- `varlevelsup`, `funcid`, `funcretset`, `funcformat`, `subLinkType`, `boolop`, `rtekind`, `paramkind`, `paramid`) e
  -- as assinaturas dos filhos, em ordem. O termo canônico é a assinatura EXATA de `SCALARARRAYOPEXPR` com o operador
  -- `=(uuid,uuid)` e `useOr`, sobre `VAR` da coluna `empresa_id` DAQUELA tabela (`varlevelsup 0`) e `SUBLINK` tipo 6
  -- (`ARRAY(…)`) cujo sub-select é só `FUNCEXPR` de conjunto sem argumento — qualquer coisa a mais (um filtro, um
  -- `from`, outra coluna, a função solta sem o `array (select …)`) muda a assinatura e deixa de ser o termo. A
  -- conjunção de cima é a raiz, ou filho de `BOOLEXPR and` que também está na conjunção de cima.
  -- ⚠ A trava julga a FORMA e a CLASSE; o que o recorte AUTORIZA de fato é `isolamento_tenant.sql` (a bateria A↔B).
  -- ===============================================================
  v_op_uuid := '=(uuid,uuid)'::regoperator::oid;
  v_f_unid := 'public.unidades_de_escrita()'::regprocedure::oid;
  v_op_int2 := '=(smallint,smallint)'::regoperator::oid;
  v_op_jtexto := '->>(jsonb,text)'::regoperator::oid;

  -- [laço-do-recorte:início]
  for v_rc in
    select n.nspname || '.' || c.relname || ' / ' || p.polname as chave, a.tipo, a.arvore, null::text as caso,
           (select att.attnum from pg_attribute att
             where att.attrelid = c.oid and att.attname = 'empresa_id' and not att.attisdropped) as attno,
           (select att.attnum from pg_attribute att
             where att.attrelid = c.oid and att.attname = 'filial_id' and not att.attisdropped) as attno_filial,
           (select att.attnum from pg_attribute att
             where att.attrelid = c.oid and att.attname = 'snapshot_anterior' and not att.attisdropped) as attno_snap
      from pg_policy p
      join pg_class c on c.oid = p.polrelid
      join pg_namespace n on n.oid = c.relnamespace
      cross join lateral (values ('using', p.polqual::text), ('with check', p.polwithcheck::text)) as a (tipo, arvore)
     where n.nspname = 'public' and a.arvore is not null
    union all
    select '(árvore sintética ' || s.caso || ')', 'using', s.arvore, s.caso, 99::int2, 6::int2, 18::int2
      from (values
        ('recorte-canonico', format(
           '{SCALARARRAYOPEXPR :opno %s :opfuncid 2956 :useOr true :args ({VAR :varno 1 :varattno 99 :varlevelsup 0} '
           '{SUBLINK :subLinkType 6 :testexpr <> :subselect {QUERY :rtable <> :jointree {FROMEXPR :fromlist <> :quals <>} '
           ':targetList ({TARGETENTRY :expr {FUNCEXPR :funcid %s :funcretset true :funcformat 0 :args <>} :resno 1})}})}',
           v_op_uuid, 'public.empresas_do_membro()'::regprocedure::oid)),
        ('recorte-em-and', format(
           '{BOOLEXPR :boolop and :args ({CONST :consttype 16} {SCALARARRAYOPEXPR :opno %s :opfuncid 2956 :useOr true '
           ':args ({VAR :varno 1 :varattno 99 :varlevelsup 0} {SUBLINK :subLinkType 6 :testexpr <> :subselect {QUERY '
           ':rtable <> :jointree {FROMEXPR :fromlist <> :quals <>} :targetList ({TARGETENTRY :expr {FUNCEXPR :funcid %s '
           ':funcretset true :funcformat 0 :args <>} :resno 1})}})})}',
           v_op_uuid, 'public.empresas_do_membro()'::regprocedure::oid)),
        ('recorte-em-or', format(
           '{BOOLEXPR :boolop or :args ({CONST :consttype 16} {SCALARARRAYOPEXPR :opno %s :opfuncid 2956 :useOr true '
           ':args ({VAR :varno 1 :varattno 99 :varlevelsup 0} {SUBLINK :subLinkType 6 :testexpr <> :subselect {QUERY '
           ':rtable <> :jointree {FROMEXPR :fromlist <> :quals <>} :targetList ({TARGETENTRY :expr {FUNCEXPR :funcid %s '
           ':funcretset true :funcformat 0 :args <>} :resno 1})}})})}',
           v_op_uuid, 'public.empresas_do_membro()'::regprocedure::oid)),
        ('recorte-sem-array', format(
           '{SCALARARRAYOPEXPR :opno %s :opfuncid 2956 :useOr true :args ({VAR :varno 1 :varattno 99 :varlevelsup 0} '
           '{FUNCEXPR :funcid %s :funcretset true :funcformat 0 :args <>})}',
           v_op_uuid, 'public.empresas_do_membro()'::regprocedure::oid)),
        ('recorte-outra-coluna', format(
           '{SCALARARRAYOPEXPR :opno %s :opfuncid 2956 :useOr true :args ({VAR :varno 1 :varattno 98 :varlevelsup 0} '
           '{SUBLINK :subLinkType 6 :testexpr <> :subselect {QUERY :rtable <> :jointree {FROMEXPR :fromlist <> :quals <>} '
           ':targetList ({TARGETENTRY :expr {FUNCEXPR :funcid %s :funcretset true :funcformat 0 :args <>} :resno 1})}})}',
           v_op_uuid, 'public.empresas_do_membro()'::regprocedure::oid)),
        ('recorte-com-filtro', format(
           '{SCALARARRAYOPEXPR :opno %s :opfuncid 2956 :useOr true :args ({VAR :varno 1 :varattno 99 :varlevelsup 0} '
           '{SUBLINK :subLinkType 6 :testexpr <> :subselect {QUERY :rtable <> :jointree {FROMEXPR :fromlist <> '
           ':quals {CONST :consttype 16}} :targetList ({TARGETENTRY :expr {FUNCEXPR :funcid %s :funcretset true '
           ':funcformat 0 :args <>} :resno 1})}})}',
           v_op_uuid, 'public.empresas_do_membro()'::regprocedure::oid)),
        ('pares', format(
           '{SUBLINK :subLinkType 2 :testexpr {BOOLEXPR :boolop and :args ({OPEXPR :opno %s :args ({VAR :varno 1 '
           ':varattno 99 :varlevelsup 0} {PARAM :paramkind 2 :paramid 1})} {OPEXPR :opno 94 :args ({VAR :varno 1 '
           ':varattno 6 :varlevelsup 0} {PARAM :paramkind 2 :paramid 2})})} :subselect {QUERY :rtable ({RANGETBLENTRY '
           ':alias {ALIAS :aliasname u} :eref {ALIAS :aliasname u} :rtekind 3 :functions ({RANGETBLFUNCTION :funcexpr '
           '{FUNCEXPR :funcid %s :funcretset true :funcformat 0 :args <>}})}) :jointree {FROMEXPR :fromlist '
           '({RANGETBLREF :rtindex 1}) :quals <>} :targetList ({TARGETENTRY :expr {VAR :varno 1 :varattno 1 '
           ':varlevelsup 0}} {TARGETENTRY :expr {VAR :varno 1 :varattno 2 :varlevelsup 0}})}}',
           v_op_uuid, v_f_unid)),
        ('pares-em-or', format(
           '{BOOLEXPR :boolop or :args ({CONST :consttype 16} {SUBLINK :subLinkType 2 :testexpr {BOOLEXPR :boolop and '
           ':args ({OPEXPR :opno %s :args ({VAR :varno 1 :varattno 99 :varlevelsup 0} {PARAM :paramkind 2 :paramid 1})} '
           '{OPEXPR :opno 94 :args ({VAR :varno 1 :varattno 6 :varlevelsup 0} {PARAM :paramkind 2 :paramid 2})})} '
           ':subselect {QUERY :rtable ({RANGETBLENTRY :alias {ALIAS :aliasname u} :eref {ALIAS :aliasname u} :rtekind 3 '
           ':functions ({RANGETBLFUNCTION :funcexpr {FUNCEXPR :funcid %s :funcretset true :funcformat 0 :args <>}})}) '
           ':jointree {FROMEXPR :fromlist ({RANGETBLREF :rtindex 1}) :quals <>} :targetList ({TARGETENTRY :expr {VAR '
           ':varno 1 :varattno 1 :varlevelsup 0}} {TARGETENTRY :expr {VAR :varno 1 :varattno 2 :varlevelsup 0}})}})}',
           v_op_uuid, v_f_unid)),
        ('pares-snapshot', format(
           '{SUBLINK :subLinkType 2 :testexpr {BOOLEXPR :boolop and :args ({OPEXPR :opno %s :args ({VAR :varno 1 '
           ':varattno 99 :varlevelsup 0} {PARAM :paramkind 2 :paramid 1})} {OPEXPR :opno %s :args ({COERCEVIAIO :arg '
           '{OPEXPR :opno %s :args ({VAR :varno 1 :varattno 18 :varlevelsup 0} {CONST :consttype 25})} :resulttype 21} '
           '{PARAM :paramkind 2 :paramid 2})})} :subselect {QUERY :rtable ({RANGETBLENTRY :alias {ALIAS :aliasname u} '
           ':eref {ALIAS :aliasname u} :rtekind 3 :functions ({RANGETBLFUNCTION :funcexpr {FUNCEXPR :funcid %s '
           ':funcretset true :funcformat 0 :args <>}})}) :jointree {FROMEXPR :fromlist ({RANGETBLREF :rtindex 1}) '
           ':quals <>} :targetList ({TARGETENTRY :expr {VAR :varno 1 :varattno 1 :varlevelsup 0}} {TARGETENTRY :expr '
           '{VAR :varno 1 :varattno 2 :varlevelsup 0}})}}',
           v_op_uuid, v_op_int2, v_op_jtexto, v_f_unid)),
        ('pares-segundo-literal', format(
           '{SUBLINK :subLinkType 2 :testexpr {BOOLEXPR :boolop and :args ({OPEXPR :opno %s :args ({VAR :varno 1 '
           ':varattno 99 :varlevelsup 0} {PARAM :paramkind 2 :paramid 1})} {OPEXPR :opno %s :args ({CONST :consttype 21} '
           '{PARAM :paramkind 2 :paramid 2})})} :subselect {QUERY :rtable ({RANGETBLENTRY :alias {ALIAS :aliasname u} '
           ':eref {ALIAS :aliasname u} :rtekind 3 :functions ({RANGETBLFUNCTION :funcexpr {FUNCEXPR :funcid %s '
           ':funcretset true :funcformat 0 :args <>}})}) :jointree {FROMEXPR :fromlist ({RANGETBLREF :rtindex 1}) '
           ':quals <>} :targetList ({TARGETENTRY :expr {VAR :varno 1 :varattno 1 :varlevelsup 0}} {TARGETENTRY :expr '
           '{VAR :varno 1 :varattno 2 :varlevelsup 0}})}}',
           v_op_uuid, v_op_int2, v_f_unid)),
        ('pares-segundo-outra-coluna', format(
           '{SUBLINK :subLinkType 2 :testexpr {BOOLEXPR :boolop and :args ({OPEXPR :opno %s :args ({VAR :varno 1 '
           ':varattno 99 :varlevelsup 0} {PARAM :paramkind 2 :paramid 1})} {OPEXPR :opno %s :args ({VAR :varno 1 '
           ':varattno 7 :varlevelsup 0} {PARAM :paramkind 2 :paramid 2})})} :subselect {QUERY :rtable ({RANGETBLENTRY '
           ':alias {ALIAS :aliasname u} :eref {ALIAS :aliasname u} :rtekind 3 :functions ({RANGETBLFUNCTION :funcexpr '
           '{FUNCEXPR :funcid %s :funcretset true :funcformat 0 :args <>}})}) :jointree {FROMEXPR :fromlist '
           '({RANGETBLREF :rtindex 1}) :quals <>} :targetList ({TARGETENTRY :expr {VAR :varno 1 :varattno 1 '
           ':varlevelsup 0}} {TARGETENTRY :expr {VAR :varno 1 :varattno 2 :varlevelsup 0}})}}',
           v_op_uuid, v_op_int2, v_f_unid))
      ) as s (caso, arvore)
  loop
    if v_rc.caso is not null then
      v_rr_casos := v_rr_casos + 1;
    end if;
    v_rc_tipos := '{}'; v_rc_campos := '{}'; v_rc_filhos := '{}'; v_rc_conj := '{}'; v_rc_bool := '{}';
    v_rc_canon := '{}'; v_rc_fora := 0; v_rc_pc := 0; v_rc_pt := 0; v_rc_funcs := '{}'; v_rc_campo := null;
    v_rc_pcol := 0; v_rc_psnap := 0; v_rc_pmal := 0;
    -- as duas assinaturas, com a coluna `empresa_id` DESTA tabela (sem a coluna, -1: nada casa)
    v_re_canon := format('^SCALARARRAYOPEXPR\{opno=%s;useOr=true\}\[VAR\{varno=1;varattno=%s;varlevelsup=0\}\[\]'
                         'SUBLINK\{subLinkType=6\}\[QUERY\{\}\[FROMEXPR\{\}\[\]TARGETENTRY\{\}\['
                         'FUNCEXPR\{funcid=(\d+);funcretset=true;funcformat=0\}\[\]\]\]\]\]$',
                         v_op_uuid, coalesce(v_rc.attno, -1));
    v_re_pares := format('^SUBLINK\{subLinkType=2\}\[BOOLEXPR\{boolop=and\}\[OPEXPR\{opno=%s\}\['
                         'VAR\{varno=1;varattno=%s;varlevelsup=0\}\[\]PARAM\{paramkind=2;paramid=1\}\[\]\]'
                         'OPEXPR\{opno=\d+\}\[.*PARAM\{paramkind=2;paramid=2\}\[\]\]\]QUERY\{\}\['
                         'RANGETBLENTRY\{rtekind=3\}\[ALIAS\{\}\[\]ALIAS\{\}\[\]RANGETBLFUNCTION\{\}\['
                         'FUNCEXPR\{funcid=%s;funcretset=true;funcformat=0\}\[\]\]\]FROMEXPR\{\}\[RANGETBLREF\{\}\[\]\]'
                         'TARGETENTRY\{\}\[VAR\{varno=1;varattno=1;varlevelsup=0\}\[\]\]'
                         'TARGETENTRY\{\}\[VAR\{varno=1;varattno=2;varlevelsup=0\}\[\]\]\]\]$',
                         v_op_uuid, coalesce(v_rc.attno, -1), v_f_unid);
    -- o SEGUNDO membro, conferido (revisão adversarial da F66): a coluna filial_id DESTA tabela, com `=(smallint,smallint)`;
    -- ou — só onde a tabela tem `snapshot_anterior` — `(snapshot_anterior ->> <texto>)::smallint` (a chave do texto, a
    -- 16c confere pelo deparse). Qualquer outra coisa no lugar (um literal, outra coluna, outro operador) é par MAL formado.
    v_re_par_col := replace(v_re_pares, 'OPEXPR\{opno=\d+\}\[.*PARAM\{paramkind=2;paramid=2\}\[\]\]',
                            format('OPEXPR\{opno=%s\}\[VAR\{varno=1;varattno=%s;varlevelsup=0\}\[\]'
                                   'PARAM\{paramkind=2;paramid=2\}\[\]\]', v_op_int2, coalesce(v_rc.attno_filial, -1)));
    v_re_par_snap := replace(v_re_pares, 'OPEXPR\{opno=\d+\}\[.*PARAM\{paramkind=2;paramid=2\}\[\]\]',
                             format('OPEXPR\{opno=%s\}\[COERCEVIAIO\{\}\[OPEXPR\{opno=%s\}\['
                                    'VAR\{varno=1;varattno=%s;varlevelsup=0\}\[\]CONST\{\}\[\]\]\]'
                                    'PARAM\{paramkind=2;paramid=2\}\[\]\]',
                                    v_op_int2, v_op_jtexto, coalesce(v_rc.attno_snap, -1)));
    if v_re_par_col = v_re_pares or v_re_par_snap = v_re_pares then
      raise exception 'F66: o molde do segundo membro do par não casou no v_re_pares (a regex mudou?)';
    end if;
    -- um token por casamento: [1] abre nó · [2] fecha nó · [3] nome de campo · [4] valor (a regex do bloco 4)
    for v_m in
      select t.m
        from regexp_matches(v_rc.arvore,
               '(\{[A-Z_]+)|(\})|(:[A-Za-z_]+)|("(?:[^"\\]|\\.)*"|(?:[^\s{}()\[\]"\\]|\\.)+)', 'g')
             with ordinality as t (m, i)
       order by t.i
    loop
      v_rc_topo := coalesce(array_length(v_rc_tipos, 1), 0);
      if v_m[1] is not null then
        -- abre nó: está na conjunção de cima se é a raiz, ou filho de BOOLEXPR and que está nela
        v_rc_conj := v_rc_conj || (v_rc_topo = 0 or (v_rc_tipos[v_rc_topo] = 'BOOLEXPR'
                                                     and v_rc_bool[v_rc_topo] = 'and' and v_rc_conj[v_rc_topo]));
        v_rc_tipos := v_rc_tipos || ltrim(v_m[1], '{');
        v_rc_campos := v_rc_campos || ''::text;
        v_rc_filhos := v_rc_filhos || ''::text;
        v_rc_bool := v_rc_bool || null::text;
      elsif v_m[2] is not null then
        -- fecha nó: a assinatura dele, e ela sobe para o pai
        if v_rc_topo = 0 then
          raise exception 'F66: árvore desbalanceada em %', v_rc.chave;
        end if;
        v_rc_sig := v_rc_tipos[v_rc_topo] || '{' || rtrim(v_rc_campos[v_rc_topo], ';') || '}['
                    || v_rc_filhos[v_rc_topo] || ']';
        if v_rc_sig ~ v_re_canon then
          if v_rc_conj[v_rc_topo] then
            v_rc_canon := v_rc_canon || (select pr.proname::text from pg_proc pr
                                          where pr.oid = substring(v_rc_sig from v_re_canon)::oid);
          else
            v_rc_fora := v_rc_fora + 1;
          end if;
        elsif v_rc_sig ~ v_re_pares then
          v_rc_pt := v_rc_pt + 1;
          if v_rc_conj[v_rc_topo] then
            v_rc_pc := v_rc_pc + 1;
          end if;
          if v_rc_sig ~ v_re_par_col then
            if v_rc_conj[v_rc_topo] then v_rc_pcol := v_rc_pcol + 1; end if;
          elsif v_rc_sig ~ v_re_par_snap then
            if v_rc_conj[v_rc_topo] then v_rc_psnap := v_rc_psnap + 1; end if;
          else
            v_rc_pmal := v_rc_pmal + 1;
          end if;
        end if;
        if v_rc_topo > 1 then
          v_rc_filhos[v_rc_topo - 1] := v_rc_filhos[v_rc_topo - 1] || v_rc_sig;
        end if;
        v_rc_tipos := v_rc_tipos[1:v_rc_topo - 1];
        v_rc_campos := v_rc_campos[1:v_rc_topo - 1];
        v_rc_filhos := v_rc_filhos[1:v_rc_topo - 1];
        v_rc_conj := v_rc_conj[1:v_rc_topo - 1];
        v_rc_bool := v_rc_bool[1:v_rc_topo - 1];
      elsif v_m[3] is not null then
        v_rc_campo := v_m[3];
      else
        -- valor do campo anterior: só os que decidem entram na assinatura
        if v_rc_campo is not null and v_rc_topo > 0 then
          if (v_rc_tipos[v_rc_topo], v_rc_campo) in (
               ('VAR', ':varno'), ('VAR', ':varattno'), ('VAR', ':varlevelsup'),
               ('FUNCEXPR', ':funcid'), ('FUNCEXPR', ':funcretset'), ('FUNCEXPR', ':funcformat'),
               ('SCALARARRAYOPEXPR', ':opno'), ('SCALARARRAYOPEXPR', ':useOr'), ('OPEXPR', ':opno'),
               ('SUBLINK', ':subLinkType'), ('BOOLEXPR', ':boolop'), ('RANGETBLENTRY', ':rtekind'),
               ('PARAM', ':paramkind'), ('PARAM', ':paramid')) then
            v_rc_campos[v_rc_topo] := v_rc_campos[v_rc_topo] || ltrim(v_rc_campo, ':') || '=' || v_m[4] || ';';
          end if;
          if v_rc_tipos[v_rc_topo] = 'BOOLEXPR' and v_rc_campo = ':boolop' then
            v_rc_bool[v_rc_topo] := v_m[4];
          end if;
          if v_rc_tipos[v_rc_topo] = 'FUNCEXPR' and v_rc_campo = ':funcid' then
            v_rc_funcs := v_rc_funcs || v_m[4]::bigint;
          end if;
        end if;
        v_rc_campo := null;
      end if;
    end loop;
    if coalesce(array_length(v_rc_tipos, 1), 0) <> 0 then
      raise exception 'F66: árvore desbalanceada (sobrou pilha) em %', v_rc.chave;
    end if;
    if v_rc.caso is null then
      v_rr_chave := v_rr_chave || v_rc.chave;
      v_rr_tipo := v_rr_tipo || v_rc.tipo;
      v_rr_coluna := v_rr_coluna || (v_rc.attno is not null);
      v_rr_canon := v_rr_canon || array_to_string(v_rc_canon, ',');
      v_rr_fora := v_rr_fora || v_rc_fora;
      v_rr_pc := v_rr_pc || v_rc_pc;
      v_rr_pt := v_rr_pt || v_rc_pt;
      v_rr_pcol := v_rr_pcol || v_rc_pcol;
      v_rr_psnap := v_rr_psnap || v_rc_psnap;
      v_rr_pmal := v_rr_pmal || v_rc_pmal;
      v_rr_funcs := v_rr_funcs || coalesce((select string_agg(distinct pr.proname::text, ',')
                                              from pg_proc pr where pr.oid = any (v_rc_funcs::oid[])), '');
    else
      v_rc_obtida := v_rc_obtida
                     || array(select v_rc.caso || ':termo:' || x from unnest(v_rc_canon) as x)
                     || case when v_rc_fora > 0 then array[v_rc.caso || ':fora'] else '{}'::text[] end
                     || case when v_rc_pcol > 0 then array[v_rc.caso || ':pares'] else '{}'::text[] end
                     || case when v_rc_psnap > 0 then array[v_rc.caso || ':pares-snapshot'] else '{}'::text[] end
                     || case when v_rc_pmal > 0 then array[v_rc.caso || ':pares-mal'] else '{}'::text[] end
                     || case when v_rc_pt > v_rc_pc then array[v_rc.caso || ':pares-fora'] else '{}'::text[] end;
    end if;
  end loop;
  -- [laço-do-recorte:fim]

  -- ---------------------------------------------------------------
  -- 16a — toda policy de `public` em tabela COM `empresa_id` (lida do catálogo) cita, em cada árvore, o termo canônico
  --       da CLASSE dela na conjunção de cima. O ✗ nomeia a policy, a árvore e o defeito.
  -- ---------------------------------------------------------------
  with arv as (
    select * from unnest(v_rr_chave, v_rr_tipo, v_rr_coluna, v_rr_canon, v_rr_fora, v_rr_funcs)
      as x (chave, tipo, coluna, canon, fora, funcs)
  ), pol as (
    select a.chave, string_to_array(string_agg(a.funcs, ','), ',') as funcs from arv a group by a.chave
  ), classe as (
    select p.chave,
           -- F72B: a classe das 24 de k_cargo_por_conjunto vem da LISTA, por nome (a árvore delas cita só o conjunto);
           -- as outras, da tabela-verdade, pela primeira função que a árvore cita
           coalesce(
           (select split_part(k.e, '|', 3) from unnest(k_cargo_por_conjunto) as k (e) where split_part(k.e, '|', 1) = p.chave),
           (select split_part(k.e, ':', 2) from unnest(k_recorte_classe) with ordinality as k (e, i)
             where split_part(k.e, ':', 1) = any (p.funcs) order by k.i limit 1)) as fn
      from pol p
  ), julgado as (
    select a.chave, a.tipo,
           case
             when c.fn is null then 'sem classe (fora de k_cargo_por_conjunto e da tabela-verdade k_recorte_classe)'
             -- F72: a classe da leitura (o recorte sozinho, sem função de cargo nem de escrita) só vale para SELECT
             when c.fn = 'empresas_do_membro' and exists (
                    select 1 from pg_policies pp
                     where pp.schemaname || '.' || pp.tablename || ' / ' || pp.policyname = a.chave
                       and pp.cmd <> 'SELECT') then
               'a classe da leitura (empresas_do_membro) numa policy que não é de SELECT'
             -- F72, revisão adversarial (10/12/2026): e só numa policy de SELECT de uma tabela de `k_leitura_recorte` (as
             -- 19). Sem esta regra, uma policy de SELECT de tabela de CARGO (`eventos_admin / admin le auditoria`,
             -- `import_logs / leitura operador`, que leem por `e_admin()` + `empresas_de_admin()`) reduzida ao recorte
             -- `empresa_id = any (array (select public.empresas_do_membro()))` passaria verde: a classe dela viraria a da
             -- leitura, o termo casaria, e a auditoria do admin ficaria legível por todo membro (a 6b só olha o piso).
             -- MEDIDO no estado final (mesa PGlite, base-0253): as policies de public e de storage que citam
             -- `empresas_do_membro` são EXATAMENTE as 19 de `k_leitura_recorte` (todas SELECT, todas no USING); nenhuma de
             -- storage, nenhuma outra de public — então não há exceção nominal a declarar. Uma que nascer legítima fora das
             -- 19 entra em `k_leitura_recorte` (e na 6a-quater) por decisão escrita, nunca por afrouxar esta linha.
             when c.fn = 'empresas_do_membro' and not exists (
                    select 1 from pg_policies pp
                     where pp.schemaname || '.' || pp.tablename || ' / ' || pp.policyname = a.chave
                       and pp.schemaname = 'public' and pp.cmd = 'SELECT'
                       and pp.tablename = any (k_leitura_recorte)) then
               'a classe da leitura (empresas_do_membro) numa policy de SELECT de tabela fora de k_leitura_recorte (as 19) — tabela de cargo lê pelo conjunto do cargo (empresas_de_admin)'
             when a.canon = '' and a.fora > 0 then 'o termo está fora da conjunção de cima (num or)'
             when a.canon = '' then 'sem o termo empresa_id = any (array (select public.' || c.fn || '()))'
             when not (c.fn = any (string_to_array(a.canon, ','))) then
               'função errada: ' || a.canon || ' (a classe pede ' || c.fn || ')'
             when exists (select 1 from unnest(string_to_array(a.canon, ',')) as f where f <> c.fn) then
               'função a mais: ' || a.canon || ' (a classe pede só ' || c.fn || ')'
           end as defeito
      from arv a join classe c on c.chave = a.chave
     where a.coluna
  )
  select count(*), count(*) filter (where j.defeito is not null),
         coalesce(string_agg(j.chave || ' (' || j.tipo || '): ' || j.defeito, '; ' order by j.chave, j.tipo)
                    filter (where j.defeito is not null), '')
    into v_univ, v_cnt, v_lista
    from julgado j;
  if pg_temp.assert_zero_de(
       '16a toda policy de public em tabela com empresa_id cita o termo empresa_id = any (array (select public.<fn>())) da CLASSE dela, em cada árvore, na conjunção de cima' ||
       case when v_cnt > 0 then ' — ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 16b — a tabela-verdade não guarda fantasma: toda função de `k_recorte_classe` (os dois lados) existe em public.
  -- ---------------------------------------------------------------
  select count(*), count(*) filter (where not exists (
           select 1 from pg_proc pr join pg_namespace n on n.oid = pr.pronamespace
            where n.nspname = 'public' and pr.proname = s.nome)),
         coalesce(string_agg(s.nome, ', ') filter (where not exists (
           select 1 from pg_proc pr join pg_namespace n on n.oid = pr.pronamespace
            where n.nspname = 'public' and pr.proname = s.nome)), '')
    into v_univ, v_cnt, v_lista
    from (select distinct x as nome
            from unnest(k_recorte_classe) as e, unnest(array[split_part(e, ':', 1), split_part(e, ':', 2)]) as x
          -- F72B: e o conjunto de cada uma das 24 de k_cargo_por_conjunto
          union
          select split_part(e, '|', 3) from unnest(k_cargo_por_conjunto) as e) as s;
  if pg_temp.assert_zero_de(
       '16b toda função da tabela-verdade do recorte (k_recorte_classe) e dos conjuntos de k_cargo_por_conjunto existe em public' ||
       case when v_cnt > 0 then ' — não existe: ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 16c — A FORMA DE PARES, nos dois sentidos: cada policy de `k_recorte_unidade` tem, em TODA árvore, exatamente os
  --       pares declarados na conjunção de cima (e nenhum fora dela); e toda policy com pares está na lista.
  -- ---------------------------------------------------------------
  -- Revisão adversarial da F66: o segundo membro de cada par é conferido — em toda árvore da lista, EXATAMENTE um par
  -- sobre a coluna `filial_id` da linha e os demais sobre o snapshot (`movimentacoes`: um e um); nenhum par mal formado
  -- em policy nenhuma; e o par do snapshot lê a chave `filial_id` (pelo deparse — a árvore não guarda o texto do CONST).
  with arv as (
    select * from unnest(v_rr_chave, v_rr_tipo, v_rr_pc, v_rr_pt, v_rr_pcol, v_rr_psnap, v_rr_pmal)
      as x (chave, tipo, pc, pt, pcol, psnap, pmal)
  ), lista as (
    select split_part(e, ':', 1) as chave, split_part(e, ':', 2)::int as n from unnest(k_recorte_unidade) as e
  )
  select (select count(*) from arv), count(*), coalesce(string_agg(s.d, '; ' order by s.d), '')
    into v_univ, v_cnt, v_lista
    from (
      select l.chave || ' (' || a.tipo || '): ' || a.pc || ' par(es) na conjunção e ' || (a.pt - a.pc)
             || ' fora dela, a lista declara ' || l.n as d
        from lista l join arv a on a.chave = l.chave
       where a.pc <> l.n or a.pt <> a.pc
      union all
      select l.chave || ' (' || a.tipo || '): o segundo membro — ' || a.pcol || ' par(es) sobre filial_id e ' || a.psnap
             || ' sobre o snapshot (tem de ser 1 sobre filial_id e o resto sobre o snapshot)'
        from lista l join arv a on a.chave = l.chave
       where a.pc = l.n and (a.pcol <> 1 or a.pcol + a.psnap <> l.n)
      union all
      select a.chave || ' (' || a.tipo || '): ' || a.pmal || ' par(es) com o segundo membro fora da forma (nem filial_id da linha, nem o snapshot)'
        from arv a where a.pmal > 0
      union all
      select a.chave || ' (' || a.tipo || '): o par do snapshot não lê a chave filial_id'
        from arv a
       where a.psnap > 0
         and not exists (
           select 1 from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
            where n.nspname || '.' || c.relname || ' / ' || p.polname = a.chave
              and position('(snapshot_anterior ->> ''filial_id''::text)' in
                           pg_get_expr(case a.tipo when 'using' then p.polqual else p.polwithcheck end, p.polrelid)) > 0)
      union all
      select l.chave || ': não é policy viva' from lista l where not exists (select 1 from arv a where a.chave = l.chave)
      union all
      select distinct a.chave || ': tem pares e não está em k_recorte_unidade'
        from arv a where a.pt > 0 and not exists (select 1 from lista l where l.chave = a.chave)
    ) as s;
  if pg_temp.assert_zero_de(
       '16c as policies de escrita por unidade (k_recorte_unidade) têm os pares sobre unidades_de_escrita() em toda árvore, na conjunção de cima, e só elas' ||
       case when v_cnt > 0 then ' — ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 16d — nenhuma policy de public ou storage chama `pode_escrever_filial` (a dependência que o Postgres registra
  --       da policy na função — sem ler texto). A regra por linha virou os pares; a função fica para o corpo das RPCs.
  -- ---------------------------------------------------------------
  select count(*),
         count(*) filter (where exists (
           select 1 from pg_depend d
            where d.classid = 'pg_policy'::regclass and d.objid = p.oid
              and d.refclassid = 'pg_proc'::regclass
              and d.refobjid = 'public.pode_escrever_filial(smallint)'::regprocedure)),
         coalesce(string_agg(n.nspname || '.' || c.relname || ' / ' || p.polname, ', ') filter (where exists (
           select 1 from pg_depend d
            where d.classid = 'pg_policy'::regclass and d.objid = p.oid
              and d.refclassid = 'pg_proc'::regclass
              and d.refobjid = 'public.pode_escrever_filial(smallint)'::regprocedure)), '')
    into v_univ, v_cnt, v_lista
    from pg_policy p
    join pg_class c on c.oid = p.polrelid
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname in ('public', 'storage');
  if pg_temp.assert_zero_de(
       '16d nenhuma policy de public ou storage chama pode_escrever_filial (a escrita por unidade é a forma de pares)' ||
       case when v_cnt > 0 then ' — chama: ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 16e — AS EXCEÇÕES NOMINAIS DO RECORTE, nos dois sentidos: policy de public em tabela SEM `empresa_id` só se estiver
  --       em `k_recorte_excecoes`; e toda entrada é policy viva numa tabela que continua sem a coluna.
  -- ---------------------------------------------------------------
  with pol as (
    select n.nspname || '.' || c.relname || ' / ' || p.polname as chave,
           exists (select 1 from pg_attribute att
                    where att.attrelid = c.oid and att.attname = 'empresa_id' and not att.attisdropped) as coluna
      from pg_policy p
      join pg_class c on c.oid = p.polrelid
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public'
  )
  select (select count(*) from pol) + array_length(k_recorte_excecoes, 1), count(*),
         coalesce(string_agg(s.d, '; ' order by s.d), '')
    into v_univ, v_cnt, v_lista
    from (
      select pol.chave || ' (em tabela sem empresa_id e fora de k_recorte_excecoes)' as d
        from pol where not pol.coluna and not (pol.chave = any (k_recorte_excecoes))
      union all
      select e || ' (exceção sem policy viva em tabela sem a coluna — tire a linha)'
        from unnest(k_recorte_excecoes) as e
       where not exists (select 1 from pol where pol.chave = e and not pol.coluna)
    ) as s;
  if pg_temp.assert_zero_de(
       '16e toda policy de public em tabela sem empresa_id é exceção nominal (k_recorte_excecoes), e toda exceção ainda descreve o banco' ||
       case when v_cnt > 0 then ' — ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 16f — `to authenticated` em TODA policy de public e de storage.objects (R-ACC-72, item 2): sem ele a policy é
  --       avaliada também para `anon` (a documentação da Supabase: o `TO` sozinho elimina o custo para quem não é o
  --       papel). Nasceu verde (fato 4 da ordem F66); a prova de que sabe ficar vermelha é a sabotagem B.
  -- ---------------------------------------------------------------
  select count(*),
         count(*) filter (where p.polroles is distinct from array['authenticated'::regrole::oid]),
         coalesce(string_agg(n.nspname || '.' || c.relname || ' / ' || p.polname, ', ')
                    filter (where p.polroles is distinct from array['authenticated'::regrole::oid]), '')
    into v_univ, v_cnt, v_lista
    from pg_policy p
    join pg_class c on c.oid = p.polrelid
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname in ('public', 'storage');
  if pg_temp.assert_zero_de(
       '16f toda policy de public e storage é to authenticated (e só authenticated)' ||
       case when v_cnt > 0 then ' — outro papel: ' || v_lista else '' end,
       v_cnt, v_univ) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ---------------------------------------------------------------
  -- 16g — A GUARDA DO ANALISADOR DO RECORTE: as árvores sintéticas produzem EXATAMENTE os achados esperados, nos dois
  --       sentidos. Sem ela, um laço quebrado deixaria 16a/16c verdes por não reconhecer termo nenhum — ou reprovaria
  --       tudo por reconhecer o que não é termo.
  -- ---------------------------------------------------------------
  select count(*), coalesce(string_agg(d, ', ' order by d), '')
    into v_cnt, v_lista
    from (
      select 'não achou ' || e as d from unnest(k_recorte_guarda_esperada) as e where not (e = any (v_rc_obtida))
      union all
      select distinct 'achou a mais ' || o from unnest(v_rc_obtida) as o where not (o = any (k_recorte_guarda_esperada))
    ) as diferencas;
  if pg_temp.assert_zero_de(
       '16g o analisador do recorte reconhece o termo e os pares só onde eles estão (' || v_rr_casos || ' árvores sintéticas)' ||
       case when v_cnt > 0 then ' — ' || v_lista else '' end,
       v_cnt, (array_length(k_recorte_guarda_esperada, 1) + 4 * v_rr_casos)::bigint) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- ===============================================================
  -- BLOCO 3-bis — A PUBLICATION AMARRADA À RLS DA TABELA (F67B, 16/11/2026; o §9 estendido)
  -- ===============================================================
  -- "RLS na publication" não é objeto do Postgres: uma publication não tem policy. O Realtime da Supabase entrega cada
  -- INSERT/UPDATE a um assinante SÓ se a policy de SELECT da TABELA deixa aquele assinante ler a linha, com o JWT dele
  -- (docs oficiais, "Postgres Changes" e "Realtime Authorization"; PLAN-F67B, decisão 13). Então a trava de verdade é:
  -- toda tabela da publication tem RLS, a coluna da empresa e uma policy de SELECT com o RECORTE de empresa da F66 na
  -- conjunção de cima — lida pela FORMA (as árvores do laço do recorte acima, nunca por md5). E a ressalva da doc:
  -- "RLS policies are not applied to DELETE": o evento de DELETE vai a todo assinante da tabela. Com a RLS ligada, a doc
  -- garante que o `old` leva só a chave primária, mesmo com replica identity FULL; com FULL e a RLS DESLIGADA, levaria a
  -- linha velha INTEIRA. A RLS ligada é de outro roteiro (seguranca_catalogo.sql) — por isso a replica identity também é
  -- travada aqui, na forma conservadora (9e): defesa em profundidade, para que só a chave viaje em qualquer caso.
  -- A lista do TS (`TABELAS_ASSINADAS`) é conferida contra `k_realtime` na mesa (assinatura-realtime.test.ts).
  -- ---------------------------------------------------------------
  -- 9c — toda tabela da publication tem a coluna `empresa_id` e ao menos uma policy PERMISSIVA de SELECT. (A RLS LIGADA
  --      em toda tabela de `public` — as da publication inclusive — é o fato de seguranca_catalogo.sql, F48 Decisão 2:
  --      não se duplica aqui.)
  select count(*), coalesce(string_agg(t.tablename || ' (' || concat_ws(', ',
           case when not exists (select 1 from pg_attribute att where att.attrelid = c.oid
                                   and att.attname = 'empresa_id' and not att.attisdropped) then 'sem empresa_id' end,
           case when not exists (select 1 from pg_policy p where p.polrelid = c.oid and p.polcmd in ('r', '*')
                                   and p.polpermissive) then 'sem policy de SELECT' end) || ')', '; ' order by t.tablename), '')
    into v_cnt, v_lista
    from pg_publication_tables t
    join pg_class c on c.oid = (quote_ident(t.schemaname) || '.' || quote_ident(t.tablename))::regclass
   where t.pubname = 'supabase_realtime'
     and (not exists (select 1 from pg_attribute att where att.attrelid = c.oid
                        and att.attname = 'empresa_id' and not att.attisdropped)
          or not exists (select 1 from pg_policy p where p.polrelid = c.oid and p.polcmd in ('r', '*') and p.polpermissive));
  select count(*) into v_univ from pg_publication_tables t where t.pubname = 'supabase_realtime';
  if pg_temp.assert_zero_de(
       '9c toda tabela da publication do Realtime tem empresa_id e policy de SELECT (a RLS ligada é de seguranca_catalogo.sql)' ||
       case when v_cnt > 0 then ' — falta: ' || v_lista else '' end,
       v_cnt, greatest(v_univ, 1)) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- 9d — toda policy PERMISSIVA de SELECT (ou ALL) de tabela da publication tem, no USING, o termo canônico de empresa
  --      na conjunção de cima (`empresa_id = any (array (select public.<fn>()))` — o analisador da 16a, pela forma).
  with arv as (
    select * from unnest(v_rr_chave, v_rr_tipo, v_rr_canon) as x (chave, tipo, canon)
  )
  select count(*), coalesce(string_agg(t.tablename || ' / ' || p.polname, ', ' order by t.tablename, p.polname), '')
    into v_cnt, v_lista
    from pg_publication_tables t
    join pg_class c on c.oid = (quote_ident(t.schemaname) || '.' || quote_ident(t.tablename))::regclass
    join pg_policy p on p.polrelid = c.oid and p.polcmd in ('r', '*') and p.polpermissive
   where t.pubname = 'supabase_realtime'
     and not exists (select 1 from arv a
                      where a.chave = t.schemaname || '.' || t.tablename || ' / ' || p.polname
                        and a.tipo = 'using' and a.canon <> '');
  select count(*) into v_univ
    from pg_publication_tables t
    join pg_class c on c.oid = (quote_ident(t.schemaname) || '.' || quote_ident(t.tablename))::regclass
    join pg_policy p on p.polrelid = c.oid and p.polcmd in ('r', '*') and p.polpermissive
   where t.pubname = 'supabase_realtime';
  if pg_temp.assert_zero_de(
       '9d toda policy de SELECT de tabela da publication tem o recorte de empresa na conjunção de cima (pela forma)' ||
       case when v_cnt > 0 then ' — sem o recorte: ' || v_lista else '' end,
       v_cnt, greatest(v_univ, 1)) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  -- 9e — nenhuma tabela da publication tem replica identity FULL (o DELETE não passa pela RLS: com FULL e a RLS
  --      desligada, a linha velha inteira iria a todo assinante de toda empresa; com a RLS ligada, só a chave — a trava
  --      não depende do outro roteiro).
  select count(*), coalesce(string_agg(t.tablename, ', ' order by t.tablename), '')
    into v_cnt, v_lista
    from pg_publication_tables t
    join pg_class c on c.oid = (quote_ident(t.schemaname) || '.' || quote_ident(t.tablename))::regclass
   where t.pubname = 'supabase_realtime' and c.relreplident = 'f';
  select count(*) into v_univ from pg_publication_tables t where t.pubname = 'supabase_realtime';
  if pg_temp.assert_zero_de(
       '9e nenhuma tabela da publication tem replica identity FULL (o DELETE não passa pela RLS)' ||
       case when v_cnt > 0 then ' — FULL: ' || v_lista else '' end,
       v_cnt, greatest(v_univ, 1)) then
    v_ok := v_ok + 1;
  else
    v_falhas := v_falhas + 1;
  end if;

  raise notice 'FIM catalogo_policies: % asserções, % falhas', v_ok + v_falhas, v_falhas;
end $$;
