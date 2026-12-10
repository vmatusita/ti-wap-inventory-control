# CLAUDE.md — supabase/

Carrega quando você lê/edita algo em `supabase/**` (migrations, tests, ci). A regra
transversal — nunca editar migration já aplicada, nova migration exige `npm run db:lock` no
mesmo commit — já está na raiz. Aqui, o detalhe de cada subpasta.

## `migrations/`

- **`migrations.lock.json` é a TRAVA executável (F46).** Mapeia arquivo → sha256 do conteúdo
  normalizado (CRLF→LF). `src/lib/validators/migrations-lock.test.ts` reprova quando uma
  migration travada muda um byte, some, é renomeada, ou quando nasce migration nova ainda não
  travada. Regravado SÓ por `npm run db:lock`, e SÓ ao acrescentar migration — nunca à mão.
- **A janela `estoque.dev_destrutivo`** (GUC local à transação) é o que abre exceção à
  imutabilidade do acervo (trigger `guarda_acervo`, `0081`) — só as RPCs oficiais e a de import
  a abrem, e fecham antes de sair (inclusive no caminho de erro). `movimentacoes`/
  `lancamentos_item` recusam UPDATE/DELETE sempre; `ativos` recusa DELETE fora da janela. A
  marca `.forcado` (`0079`) só é gravável dentro dela.
- **As RPCs por empresa (F67, `0185`–`0193`).** Toda RPC destrutiva, de conta, a mesa e o import recebem `p_empresa uuid`
  como 1º argumento, sem default, e recusam linha/filial/alvo de outra empresa (42501). Uma assinatura nova com o MESMO
  nome nasce ao lado da antiga e a antiga só sai na contração, depois da janela (RUNBOOK, Anexo F67) — nenhuma sobrecarga
  pode ter default que colapse a aridade (o PostgREST resolve pelo conjunto de argumentos nomeados). O cargo dentro das
  `security definer` é o POR EMPRESA (`papel_na_empresa` e as derivadas, `pode_escrever_unidade`). **O banco não tem mais cargo sem empresa** (F72B, `0254`–`0258`): as 19 policies de leitura leem só pelo
  recorte da empresa desde a F72 (`0249`–`0253`) e as 24 de escrita e de `/admin` decidem só pelo conjunto (`empresas_de_admin()`,
  `empresas_de_escrita()`) desde a F72B (`0254`–`0257`); a `0258` derrubou `e_admin()`, `pode_escrever()` e `papel_atual()` (a 6a de
  `catalogo_policies.sql` reprova policy de `public` ou de `storage` que as cite; o rollback `F72B-desfaz.sql` as recria). Cargo novo
  na policy ou na função é SEMPRE por empresa: `papel_na_empresa(uuid)`, `e_admin_na(uuid)`, `pode_escrever_na(uuid)` (`cargo_por_empresa.sql`).
- **A RPC `apagar_ativos_conflito_filiais`** trava o grupo inteiro em dois tempos e serializa
  por `pg_advisory_xact_lock` (`0100`) — não simplifique para um lock único sem reler por que
  (deadlock entre duas sessões travando as mesmas linhas em ordens opostas; ver
  `docs/ARQUITETURA.md` §4.4). Desde a F67 (`0191`) a chave é `(hashtext('conflito_filiais_apagar'), hashtext(empresa))`
  e o grupo é recalculado DENTRO da empresa (as views agrupam por empresa da filial e chave).
- Nome/numeração: prefixo sequencial de 4 dígitos; confira o último número existente antes de criar.
- ⚠ **Função com `set search_path` chamada POR LINHA numa view `security_invoker` (v1.80.1, `0235`).** Função SQL com `SET`
  não é embutida pelo Postgres: cada linha executa uma consulta nova, e cada consulta reavalia a RLS das tabelas que a
  função lê (os initplans das policies valem uma vez por CONSULTA, não por view). Foi o que pôs 4 s em toda rota logada:
  `empresa_da_filial(a.filial_id)` por ativo em `v_conflitos_filiais` (1.634 consultas a `filiais` sob RLS por contagem do
  selo; 39 ms como o dono, 1,8 s sob RLS, ×2 na forma `count: exact` do PostgREST). A forma certa é resolver o valor UMA vez
  por pai num CTE `as materialized` (sem o `materialized` o CTE de uso único é embutido e a chamada volta à linha) e juntar
  por ele. Meça como `authenticated` com claims, nunca só como o dono: o plano é o mesmo e o custo não. A trava é
  `tests/mesa_empresa_por_unidade.sql` (C3/C7, por `pg_stat_xact_user_functions`).
- ⚠ **CTE agregado de uso único dentro de view lida sob RLS (v1.80.1, `0236`).** O Postgres embute o CTE referenciado uma
  vez; sob RLS as estimativas de linha caem (o filtro de empresa vem de initplan) e o planejador pode pôr a AGREGAÇÃO do lado
  de dentro de um nested loop — ela roda de novo por linha externa (em `v_conflitos_filiais`, o `grupos`: 1.606 voltas, ~520
  ms; como o dono, o plano era hash e 7 ms). `as materialized` fixa uma execução só. Não materialize por reflexo: em
  produção, sem RLS, a forma materializada custou ~10 ms a mais que a embutida — meça as duas, como `authenticated`.
- **A classe no cabeçalho (F63).** A partir da `0159`, todo arquivo abre com `-- classe: ADITIVA | BACKFILL |
  DESTRUTIVA` e fecha com o `ROLLBACK` escrito no rodapé; o classificador (`scripts/db/classificar-migration.mjs`) confere
  contra o que o arquivo executa. Sobrescrever dado vivo exige o bloco de `public.backups_migration` antes do comando
  (receita BACKFILL no `docs/RUNBOOK-BANCO.md`); coluna nova em tabela viva é `add column … not null default
  <não-volátil>`, sem `update`, com `lock_timeout` por `set`/`reset`.
- **`supabase/rollback/`** guarda os rollbacks de fase (fora do ledger e da trava de hash), cada um ensaiado no CI por um
  roteiro `f<N>_rollback.sql`. O de uma fase pressupõe o das fases posteriores (o da F62 roda o da F64 e o da F63
  antes; o da F63, o da F64). **Desde a F72B, o `F72B-desfaz.sql` é o PRIMEIRO rollback de todo roteiro, IMEDIATAMENTE antes do `F72-desfaz.sql`** (recria `papel_atual()`, `e_admin()` e `pode_escrever()` com o corpo, o comentário e o EXECUTE de antes da `0254` e devolve o piso de cargo às 24 policies de escrita e de `/admin`, na ordem inversa dos lotes `0257` → `0254`; idempotente, só catálogo), e os roteiros `f68b`, `f69` e `f70` reaplicam `0254`–`0258` depois da `0253` (`rollback-f72b.test.ts`; o ensaio é `tests/f72b_rollback.sql`, de três pontos: final, meio e antes). Desde a F72, o `F72-desfaz.sql` roda IMEDIATAMENTE antes do `F71-desfaz.sql` (as 19 policies de leitura de volta ao texto de antes, com o piso por extenso, na ordem inversa dos lotes `0253` → `0249`; idempotente, só catálogo, sem tocar o ledger), e os roteiros `f68b`, `f69` e `f70`, que reaplicam até a `0248`, reaplicam `0249`–`0253` depois dela (`rollback-f72.test.ts`; o ensaio é `tests/f72_rollback.sql`). Desde a F71, o `F71-desfaz.sql` (a função `versoes_visiveis_desde`) roda antes do `F70C-desfaz.sql`. Desde a v1.80.1, o `v1.80.1-desfaz.sql` (a `v_conflitos_filiais` de volta ao corpo da `0191` — desfaz a `0235` e a `0236` juntas) vem
  IMEDIATAMENTE antes de cada `F70-desfaz.sql` dos `f6x_rollback.sql`, e `f68b`/`f69` reaplicam a `0235` e a `0236` depois da `0234`
  (`rollback-v1-80-1.test.ts`; o `f70_rollback.sql` fica de fora — não desfaz nada antes da `0191`). Desde a F70, o `F70-desfaz.sql` (a função `contexto_da_sessao`, os cinco índices `*_empresa_*_idx` e as três views `v_estoque_atual`/`v_pendencias`/`v_fila_pendencias` de volta às formas da `0006`/`0060`/`0052`, sem dado) é o PRIMEIRO rollback de todo roteiro, antes do `F69B-1-desfaz-contracao.sql`, e a reaplicação vai até a `0234` (o ensaio é `tests/f70_rollback.sql`). Desde a F69B, o `F69B-1-desfaz-contracao.sql` e o `F69B-2-desfaz-expansao.sql` rodam ANTES do `F69-desfaz.sql` em todos os roteiros (e a reaplicação deles vai até a `0230`, e a da F70 depois dela, até a `0234`; o ensaio é `tests/f69b_rollback.sql`). Desde a F69, o `F69-desfaz.sql` roda ANTES do `F68B-desfaz.sql` em todos os roteiros (o gatilho de conta nova, as leituras e o vínculo por empresa saem primeiro; o ensaio é `tests/f69_rollback.sql`). Desde a F68B, o `F68B-desfaz.sql` roda ANTES do `F68-desfaz.sql` em todos os roteiros (o ao vivo da porta sai primeiro; o ensaio é `tests/f68b_rollback.sql`). Desde a F68, o `F68-desfaz.sql` roda ANTES do `F67C-desfaz.sql` em todos os roteiros de rollback (a porta pública e a
  gestão das senhas por empresa saem primeiro; o ensaio é `tests/f68_rollback.sql`). Desde a F67C, o `F67C-desfaz.sql` roda antes do primeiro `F67B-desfaz.sql` de cada roteiro
  de rollback (o `set default` das 20 primeiro). Desde a F67B, o `F67B-desfaz.sql` roda IMEDIATAMENTE antes de todo `F67-desfaz.sql` dos roteiros (as policies do Storage
  da F67B citam `e_admin_na()`/`empresas_de_admin()`, que o da F67 derruba). Desde a F67, o `F67-desfaz.sql` roda antes dos da F66 para trás, e é idempotente nos DOIS
  estados de produção (só a expansão; expansão + contração) — ele é GERADO das migrations, nunca transcrito
  (`rollback-f67.test.ts` confere a completude).
- **A plataforma tem a sua ordem de rollback (F69B).** O `F69B-desfaz` é em DOIS arquivos: `F69B-1-desfaz-contracao.sql` (a `0230`) e
  `F69B-2-desfaz-expansao.sql` (da `0229` à `0224`); os dois rodam ANTES do `F69-desfaz.sql` em todos os roteiros de rollback, e a ordem
  contra o app DEPENDE do estado — ver "A plataforma fora de `membros`" abaixo e o Anexo F69B do `docs/RUNBOOK-BANCO.md`.
- **Apply:** pelo conector ou pela Management API, ensaio primeiro (`docs/RUNBOOK-BANCO.md`). **Nunca**
  `supabase db push`, `migration repair` ou `db reset --linked` contra produção ou ensaio: o ledger não
  casa com os arquivos por construção, e quem confere o banco é a sonda de efeito, não o ledger
  (`docs/ADR-003-metodo-de-migration.md`).

- **Nenhuma `empresa_id` tem default (F67C, `0205`–`0207`).** Toda escrita numa das 20 tabelas de negócio DIZ a
  empresa — a 15l de `catalogo_policies.sql` reprova default em qualquer `empresa_id` de `public` (inclusive tabela
  nova), a 15m reprova INSERT numa das 20 sem a coluna no corpo de qualquer função. Função nova que grava no acervo tira a
  empresa do PAI pela ponte `public.empresa_da_filial(<a filial da linha>)` — sem parâmetro novo, sem ler `empresa_id`
  no corpo. Escrever a coluna não conta como lê-la (`pg_temp.sem_lista_de_escrita`, `tests/_asserts.sql`).

## A porta pública (F68, `0208`–`0212`)

- **Duas únicas funções executáveis por `anon`** em todo o `public`: `relatorio_publico_abrir` (confere a senha — bcrypt,
  dentro do banco — e abre a sessão) e `relatorio_publico_dados` (serve os relatórios GERADOS da empresa da sessão, por
  lista branca, sem nome de pessoa). A lista fechada é `k_secdef_anon` em `tests/catalogo_secdef.sql`; qualquer outra
  `security definer` com `execute` para `anon` reprova. A asserção 5 de `tests/seguranca_catalogo.sql` reprova policy que
  cite `anon` ou `public`: a porta NÃO passa por RLS, e sim por função.
- **Duas tabelas deny-all novas:** `sessoes_visualizador` (infraestrutura — sem a `guarda_empresa`; a FK composta à empresa
  da senha a prende àquela empresa) e `porta_tentativas` (o limite de tentativas). Nenhuma policy, nenhum grant: só as
  funções as tocam.
- **`pgcrypto` no bootstrap do CI:** `ci/bootstrap-roles.sql` cria o esquema `extensions` e a extensão, espelhando o
  ambiente gerenciado; a `0208` só CONFERE que ela existe (não a cria).
- Roteiros: `tests/isolamento_viewer.sql` (o visualizador só alcança a empresa da senha e só o gerado) e
  `tests/f68_rollback.sql` (o `F68-desfaz.sql`).

### O ao vivo pela porta (F68B, `0213`–`0217`)

- **Três auxiliares de leitura** por família de tabela — `relatorio_publico_ler_ativos`, `_ler_movimentacoes`, `_ler_itens` —,
  todas `security INVOKER`, `search_path` vazio, **sem EXECUTE para ninguém** (só `relatorio_publico_dados`, definer, as
  chama; a 4c de `catalogo_secdef.sql` reprova qualquer `relatorio_publico_*` fora das 2 portas executável por quem quer que
  seja). Recebem a empresa JÁ derivada da sessão e filtram toda tabela por `empresa_id`; nenhuma seleciona coluna de pessoa.
- **Os 25 pedidos `ler_*`** entram na lista fechada de `relatorio_publico_dados` (`0216`, `create or replace`; os 5 pedidos
  da F68 byte a byte) e a lista branca ganha a seção `leituras` — uma lista por pedido, nas duas pontas (`k_lista` ↔
  `lista-branca-porta.ts`). Acrescentar leitura: Anexo F68B do `docs/RUNBOOK-BANCO.md`.
- ⚠ **Armadilha das `rel_*_filiais` INVOKER.** `rel_saldo_itens_filiais` e `rel_mov_itens_filiais` (`0143`) percorrem
  `public.itens` INTEIRO; na porta não há RLS (a auxiliar corre como o dono), então a sessão de uma empresa via os itens de
  outra (nome, grupo) com saldo zero. A `0215` filtra cada linha pelo item da empresa da sessão. Toda `rel_*` nova usada
  pela porta precisa do mesmo cuidado: o recorte por filial NÃO basta quando a função varre um catálogo inteiro.
- **A contração `0217`** (`-- classe: DESTRUTIVA`, só depois do deploy e da janela): `registrar_tentativa_senha` e
  `senha_tentativas` saem; os catálogos refletem a ausência e a 5c de `empresa_no_vocabulario.sql` reprova a volta delas.
- **Rollback:** `supabase/rollback/F68B-desfaz.sql` roda ANTES do `F68-desfaz.sql` em todos os roteiros de rollback (recria as
  duas peças se faltarem, devolve `dados` ao corpo da `0212`, derruba as 3 auxiliares; idempotente nos dois estados).
- Roteiros: `tests/f68b_equivalencia.sql` (E1–E10d: a saída da porta, como `anon`, = a consulta do operador sob RLS, sem as
  colunas de pessoa), `tests/isolamento_viewer.sql` estendido (V13–V18: filial e ids de outra empresa, sessão vencida ou
  revogada, nenhuma pessoa, argumento fora da faixa, o Consolidado sem linha de outra empresa) e `tests/f68b_rollback.sql`.

## A identidade por empresa (F69, `0218`–`0223`)

- **`empresa_dominios`** (`0218`) é uma tabela deny-all de infraestrutura (RLS ligada, sem policy, sem `guarda_empresa` —
  como `membros`/`sessoes_visualizador`): PK `(empresa_id, dominio)`, CHECK de forma e teto de 100 caracteres, seed da WAP com os
  três domínios de hoje. A leitura pela API é decisão da F70. **O casamento é UMA função**, `email_casa_dominio(email, dominio)`
  (`immutable`, INVOKER, sufixo exato com o `@`, sem `like`/`ilike`); o conjunto de domínios é sempre escolhido pelo chamador
  (gatilho: alguma empresa; vínculo, busca e troca de e-mail: esta empresa). Nenhum domínio literal no corpo de função.
- **As leituras por empresa** (`0219`: `conta_por_email`, `contas_da_empresa`, `senhas_acesso_da_empresa`), todas `security
  definer`, `search_path = ''`, `e_admin_na(p_empresa)` ANTES de qualquer leitura e **42501** (nunca "vazio") para quem não é
  admin da empresa. De outra empresa, a busca devolve só o booleano `tem_outra_empresa` — nunca qual, nunca o cargo lá (ADR-002 §22).
- **O vínculo e a situação** (`0220`): `vincular_conta` cria a membership NA EMPRESA DO CONVITE (domínio DESTA empresa, 22023;
  filiais da empresa, 42501; a conta da PLATAFORMA só pela plataforma, 42501; só a "membership do gatilho" da janela da expansão
  — nascida NA MESMA TRANSAÇÃO do perfil, `membros.created_at = profiles.created_at`, de conta nova que nunca entrou — é aceita se
  já existir, o resto é 23505; depois da contração nenhuma nasce assim e o caso morre sozinho) e `definir_situacao_na_empresa`
  desativa/reativa pela regra de `definir_status_usuario`; as duas devolvem `(tinha_vinculo_ativo, tem_vinculo_ativo)` — o vínculo
  também `tem_outra_empresa` — na mesma transação e **sob a trava por conta** (`pg_advisory_xact_lock(hashtext('conta_vinculos'),
  …)`) — o app só bane no Auth quando `tem = false`, só desbane quando `tinha = false` e não gera link quando `tem_outra_empresa`.
  A trava ordena as LEITURAS; a ordem das chamadas ao Auth (depois do commit) não — risco residual registrado para a F70 (ADR-002 §22). `conferir_troca_de_email` só confere. Nenhuma
  escreve na trilha: a trilha é do app, com a empresa ALVO.
- **A leitura de perfis por colega** (`0221`): `perfis_de_colegas()` (definer, `stable`) e `alter policy "leitura operador" on
  profiles using (id = any (array (select public.perfis_de_colegas())))` — a ÚNICA policy que a F69 toca. `profiles` saiu de
  `k_piso_legada` para `k_piso_colegas` (6a-ter de `catalogo_policies.sql`): sem piso e sem legada.
- **O gatilho em DUAS etapas** (`0222` expansão, `0223` contração): `handle_new_user` lê `empresa_dominios` ("alguma empresa
  aceita"), `search_path = ''`; a `0222` AINDA cria a membership legada (o app velho grava o cargo por cima); a `0223` — SÓ
  depois do deploy, da Skew Protection esgotada e sem convite em voo (RUNBOOK, Anexo F69) — cria só o perfil. A âncora da trava
  TS↔SQL é `create or replace function public.handle_new_user` (os `revoke` da `0038`/`0041`/`0057` casariam com a ingênua).
  Roteiro novo que cria conta por `insert into auth.users` e precisa da membership planta a sua (`pg_temp.vinculo_de_fixture`
  onde a suíte acusar) — o gatilho não a cria mais.
- Roteiros: `tests/identidade_por_empresa.sql` (duas empresas fictícias: I1–I25, I2b, I11b, I13b, I22b, I23b; E1–E6 o estado da
  expansão e os limites da janela; I25 o autor legível — o critério 9), `tests/dominios_login.sql` (D0–D5: o corpo vivo com uma
  LISTA FECHADA de literais — o domínio não volta nem partido por `||` nem como regex —, a lista da legada, o CHECK, o
  casamento, o domínio de outra empresa, a contração), `tests/isolamento_tenant.sql` estendido e `tests/f69_rollback.sql` (o `F69-desfaz.sql`, idempotente nos dois
  estados de produção; RECUSA se `empresa_dominios` tiver linha além do seed da WAP — backup primeiro; devolve o EXECUTE de
  `service_role` do gatilho quando o privilégio padrão do esquema o dá, como produção e ensaio tinham antes da 0222). O CI ganhou `banned_until` e `last_sign_in_at` em `auth.users` (`ci/bootstrap-auth.sql`).

## A plataforma fora de `membros` (F69B, `0224`–`0230`)

- **O contrato.** `e_plataforma()` é a linha em `plataforma_admins` + o perfil não arquivado: **sem membership, sem `empresa_legada()`**.
  A plataforma **NUNCA** está em `membros`: o CHECK `membros_sem_cargo_dev`, a guarda `membros_guarda_dev` (recusa INSERT/UPDATE de
  `profile_id` de conta de plataforma, com e sem a janela) e o gatilho `plataforma_admins_fora_de_membros` (o simétrico), os dois sob
  `pg_advisory_xact_lock(hashtext('plataforma_membership'), …)`. Roteiro que precisa de uma plataforma planta `pg_temp.plantar_plataforma(pessoa)`
  (`_asserts.sql`); `plantar_cargo(x,'dev')` só funciona dentro de um roteiro que rodou antes o `F69B-1` (o estado de expansão).
- **O ramo da plataforma.** `empresas_do_membro()`, `empresas_de_escrita()`, `empresas_de_admin()`, `unidades_de_escrita()`
  e `perfis_de_colegas()` têm um ramo `where public.e_plataforma()` (todas as empresas, todas as filiais, todos os perfis; `papel_na_empresa` dá
  `'dev'` ANTES da membership, em toda empresa que existe; até a F72B (`0258`) o `papel_atual()` também tinha o ramo). **Quem RECRIAR qualquer das cinco (a F73, por exemplo; a F72 e a F72B só trocaram texto de policy e derrubaram funções) precisa MANTER o ramo**, e parte do corpo VIVO, não do
  arquivo. É `union`, nunca `union all`; os ramos de membership ficam como estão. As 62 policies NÃO mudam de texto (`catalogo_policies.sql`).
- **A trava do último administrador** (`0227`): `existe_outro_admin_ativo(uuid, uuid)` **sem default**, conta só `admin` ativo na empresa; escopo
  NULL dá `false` (falha fechada). Uma assinatura nova com o mesmo nome continua pedindo `drop` antes (R-ACC-50).
- **Nenhuma função de `public` CHAMA `empresa_legada()`** (`0229`); o literal só em `empresa_legada` e `empresas_com_modelo_de_termo`
  (`src/lib/auth/legada-permanente.ts`, `definer_sem_tenant.sql`).
- **O cargo dev não se concede por empresa** (`0228`): `exigir_gestao_de`/`vincular_conta` recusam o pedido `'dev'` e o alvo de plataforma
  (42501, as frases do PLAN-F69B decisão 5); `profiles_guarda_dev` trata a plataforma como dev. Conceder ou tirar a plataforma é só por
  migration (Anexo F69B).
- **A contração `0230` é `DESTRUTIVA` e a forma do DELETE com backup é a CTE dentro de UM `do`** (trava das tabelas, janela, backup + apagar num
  comando só, pós-condições): o classificador reprova o bloco canônico da F63 antes de um `DELETE`, e o CI aplica em autocommit.
- **O rollback em DUAS partes.** `F69B-1-desfaz-contracao.sql` devolve as memberships e os vínculos de `backups_migration` (nunca de literal) e
  CONSOME os pares; `F69B-2-desfaz-expansao.sql` devolve os corpos de antes da `0224` e RECUSA (`F69B_DESFAZ_2`) se alguma conta de plataforma
  viva estiver sem membership ativa na legada — e se o `F69-desfaz.sql` já tiver rodado (a primeira checagem): roteiro que repete o
  rollback num banco já desfeito roda só o `F69-desfaz` (`rollback-f69*.test.ts` conferem). **A ordem:** com a contração aplicada, parte 1 (pelo SQL do painel) → revert do app e deploy →
  parte 2 → `F69-desfaz.sql`; só com a expansão, revert e deploy → parte 2 → `F69-desfaz`. Nunca "o app primeiro" a partir do estado contraído
  (o app velho lê a membership e tranca a plataforma fora).
- Roteiros: `tests/plataforma_sem_membership.sql` (duas empresas fictícias, a plataforma sem membership: P0–P11), `tests/cargo_dev.sql`,
  `tests/cargo_por_empresa.sql`, `tests/identidade_por_empresa.sql` e `tests/isolamento_tenant.sql` reescritos para ela, e
  `tests/f69b_rollback.sql` (o ciclo aplicar → desfazer → reaplicar com dado plantado, o `valor_anterior` alterado volta como no backup).

## `ci/` — o bootstrap do job `banco-sem-docker`

O recorte MÍNIMO do que `supabase start` dava de graça, declarado à vista em vez de escondido
numa imagem de terceiro: `bootstrap-roles/-auth/-storage/-ledger.sql`, aplicados **nesta
ordem**, e `impressao-schema.sql` (a sonda de fingerprint do `RUNBOOK-BANCO.md`).

⚠ **NENHUM grant em `public` aqui.** `supabase start` também não os tem — os roteiros de
`supabase/tests/` plantam os seus próprios grants, e um grant a mais aqui faria
`seguranca_catalogo.sql` passar por um motivo errado (falso positivo mascarando uma policy que
deveria ter falhado).

## `tests/`

Roteiros SQL auto-verificáveis. Rodados por `scripts/db/rodar-roteiros.sh` — ver
`scripts/db/CLAUDE.md` para o motor (injetor de mutações, gate de deriva de tipos).

**Toda fixture numa das 20 diz a empresa (F67C):** sem o default, o INSERT sem `empresa_id` dá `23502`. Num roteiro de
empresa só, `public.empresa_legada()` explícito; num que cria outra empresa, a variável da empresa do pai da fixture.

## O Storage por empresa (F67B, `0194`–`0199`)

- **`termos`** decide pela LINHA de `termos_gerados` (`pode_ler_arquivo_termo`: membro ativo da empresa dela;
  `pode_escrever_arquivo_termo` → `pode_escrever_termo(empresa_id, ativo_ids)`, `coalesce(…, false)`). Objeto sem linha
  não é alcançável pela sessão: a faxina é a ferramenta nomeada `registrar_limpeza_termos_sem_linha` (só a plataforma,
  só arquivos sem linha há mais de 1 hora) + a Server Action que copia e remove com o service role.
- **`backups-import`** decide pela EMPRESA DO CAMINHO (`<família>/empresa-<uuid>/…`, `empresa_do_caminho_backup`) e
  `empresas_de_admin()`. As formas ANTIGAS ficam legíveis só pelo admin da WAP, pela cláusula FECHADA
  `caminho_backup_legado` (decisão 16/11-1) — nunca graváveis. Caminho novo nasce SÓ por `src/lib/storage/caminho.ts`
  (o espelho SQL são os `prefixo_backup_*(uuid, …)`); `caminho.test.ts` varre quem monta caminho por fora.
- A trava de catálogo é `supabase/tests/storage_por_empresa.sql` (blocos T, D, B, E, F, O, L); a da publication do
  Realtime é o §9 de `catalogo_policies.sql` (9c–9e).
