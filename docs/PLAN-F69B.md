# PLAN-F69B — A plataforma fora de `membros`

*01/12/2026 · ordem: [`docs/prompts/F69B-plataforma-fora-de-membros-ultracode.md`](prompts/F69B-plataforma-fora-de-membros-ultracode.md) ·
branch `f69b-plataforma-fora-de-membros` · versão `1.79.0` · migrations `0224`–`0230`.*

Este é o gabarito da fase, escrito ANTES do primeiro commit que toca `supabase/`, `src/` ou `scripts/`. É contra ele que a
revisão adversarial vai ler o código. O censo dos dois bancos está em
[`f69b-evidencias/censo/bancos-01-12.txt`](f69b-evidencias/censo/bancos-01-12.txt), com os instrumentos em
[`f69b-evidencias/instrumentos.sql`](f69b-evidencias/instrumentos.sql). Ali há só contagem, cargo, nome e texto de esquema,
configuração e hash.

**SHA de código congelado:** `5828c87a` (04/12/2026 12:32 — a constante L4 de `integridade_tenant` medida no CI; o anterior
era `2856c0a5`, a versão, e o CI dele reprovou só esse L4). Depois dele, só `docs/**` e `CHANGELOG.md`.

---

## 0. O bloqueio desta run: a F69 não fechou

A ordem é explícita: *"A F69 não fechou (a `0223` não está nos dois bancos, ou o PR de documentação da F69 não foi
mergeado, ou há trabalho da F69 sem commit na árvore). Não comece a Frente C. Entregue só o `PLAN-F69B.md` com o censo"*.
Às 13:44–13:50 de 01/12 as três condições valiam ao mesmo tempo:

| condição | medido | onde |
|---|---|---|
| a `0223` nos dois bancos | **ausente nos dois**. O ledger de produção tem 206 linhas e o do ensaio 219; os dois terminam em `handle_new_user_le_dominios` (a `0222`). O `handle_new_user` vivo é o da `0222` (md5 `4ede2da0…`, o esperado da F69). | `list_migrations` + o bloco (1) |
| o PR de documentação da F69 | **não existe**. A tag `v1.78.0` não foi publicada (`git ls-remote`: a última é `v1.77.0`). A janela da contração da F69 (12 h de Skew Protection depois do deploy das 11:50) fecha às **23:50 de 01/12**. | `git`, `RELATORIO-F69.md` §16b |
| trabalho da F69 sem commit | **sim**. O checkout principal está na branch `f69-pos-deploy` (local, sem push), com `docs/MATRIZ-REGRAS.md`, `docs/RELATORIO-F69.md` e `docs/f69-evidencias/G/tempo.txt` modificados e 2 evidências novas sem commit. A sessão da F69 está ociosa, esperando a janela. | `git status` |

**O que esta run fez.** Ela tocou só `docs/`, num worktree à parte (`../ti-wap-f69b`), para não mexer na árvore da sessão da F69:
- remediu os 15 fatos (§1);
- montou o censo e as tabelas-verdade (§2–§5);
- tomou as vinte decisões (§7);
- fixou a ordem das migrations e a do rollback (§8);
- escreveu e validou nos dois bancos os instrumentos do "antes" (§9). Entre eles, a **visão conta a conta**: 14 contas de produção, 0 autor ilegível.

**O que esta run NÃO fez.** Não fechou a F69: ela tem sessão e relatório próprios. Não tocou `supabase/`, `src/` nem `scripts/`, não abriu PR e não fez nenhuma escrita em banco.

**A retomada.** O roteiro completo está em [`RELATORIO-F69B.md`](RELATORIO-F69B.md) §1:
1. a sessão da F69 aplica a `0223` depois das 23:50, roda a Parte B e mergeia o PR de documentação com a tag `v1.78.0`;
2. a mesma ordem F69B é colada de novo. A run de execução parte desta branch, rebaseada na `main` com a F69 fechada;
3. ela refaz o §9 (o "antes" de verdade: a `0223` muda o TSV de funções e o md5 do `handle_new_user`);
4. ela confere este plano contra o código daquele dia e segue da Frente B em diante.

---

## 1. Os 15 fatos, remedidos (01/12, 13:44–13:55)

| # | O cabeçalho dizia | Medido | Divergência |
|---|---|---|---|
| 1 | F69 aberta às 13:40: faltam a `0223` nos dois bancos, a Parte B, o PR de documentação e a tag; a sessão da F69 na `f69-pos-deploy` com documentos sem commit. Esta fase = `0224`+, `1.79.0` | idem, item a item (§0). `main` = `d4e8f8f1`, `package.json` 1.78.0, última migration no disco `0223_contracao_handle_new_user.sql` | — **bloqueio ativo** |
| 2 | produção `pbtjcalbmepmrqzprusb` e ensaio `sgmvldiizsrjbxzzpmhh` `ACTIVE_HEALTHY` | os dois responderam a todas as leituras (PG 17.6 / 17.11; `rotulo_de_ambiente()` NULL / `'desenvolvimento'`) | — |
| 3 | produção: 1 empresa · 17 perfis (3 arquivados) · 14 contas · 17 memberships · dev 2, admin 2+1, operador 5+2, consulta 5 · `plataforma_admins` 2 = as 2 dev · 25 vínculos, 6 das dev | idem, número a número. E mais: **2 admins ATIVOS da WAP com conta viva**, 0 banidas, 0 dev fora da plataforma, 0 perfil sem membership, `backups_migration` **0 linhas**, `eventos_admin` 128 | — (o `backups_migration` vazio é o estado depois da retenção; a contração vai pôr as primeiras 8 linhas) |
| 4 | uma das contas da plataforma nunca fez login; ensaio sem plataforma e sem dev | idem (`plataforma_nunca_entrou` 1, 0 arquivada, 0 banida). Ensaio: 5 perfis = 5 contas = 5 memberships (admin 1+2 inativos, operador 1, consulta 1), **1 conta banida**, **1 admin ativo** | o ensaio tem 1 conta banida (já medida pela F69) |
| 5 | autoria da plataforma por FK: movimentações 872/4.038, `eventos_admin` 105/128, lançamentos 36/519, termos 14, `import_logs` 11/12, relatórios 10/15, `senhas_acesso` 6/6, anotações 5/68, colaboradores 3/145, itens/kits/pendências 0; 16 FKs | idem, e os **termos têm DUAS colunas**: `gerado_por` 14/344 e `atualizado_por` **1/29**. São 16 FKs: 15 em tabela com `empresa_id` + `plataforma_admins.profile_id`. Sem a decisão 01/12-6, **1.071** linhas ficariam com autor ilegível; com ela, **0** (o bloco (5), coluna `ilegivel_com_a_regra_nova`) | +1 coluna de autoria (`termos_gerados.atualizado_por`) |
| 6 | 9 funções com `empresa_legada()` no corpo (8 depois da `0223`): `e_plataforma`, `existe_outro_admin_ativo`, `dev_checagens_integridade`, `ultima_migracao_aplicada`, `checagens_integridade_resumo`, `ledger_de_migracoes`, `checagens_integridade_nucleo`, `empresas_com_modelo_de_termo` | Pelo regex no `prosrc` com comentários, são **9** = as 8 + o `handle_new_user` da `0222`. Mas **`empresas_com_modelo_de_termo` NÃO CHAMA a legada**: o nome está só num comentário, e o corpo carrega o **literal** do uuid da WAP. Pelo código sem comentário, são **8 chamadas** hoje e **7** depois da `0223`. O literal aparece em 2: `empresa_legada` e `empresas_com_modelo_de_termo` | a catraca precisa de **dois** predicados — chamada (lista permanente vazia) e literal (lista permanente = `empresa_legada`, `empresas_com_modelo_de_termo`) (decisão 6) |
| 7 | `e_plataforma()` citada por 7 funções; `plataforma_admins` lida por 3 | idem: `papel_na_empresa`, `apagar_usuario`, `encerrar_sessoes_usuario`, `registrar_limpeza_termos_sem_linha`, `vincular_conta`, `conta_por_email`, `conferir_troca_de_email`; `plataforma_admins` em `e_plataforma`, `vincular_conta`, `conta_por_email` | — |
| 8 | 26 funções citam `membros`, 19 citam `'dev'`; gatilhos `membros_guarda_dev`, `profiles_guarda_dev`, `trg_on_auth_user_created`; `operador_filiais_deriva_membership` | idem (26 e 19). **48** funções citam algum termo do vocabulário da fase (§2). E mais: **`e_dev()` não existe** no banco (caiu na `0193`). `guarda_acervo`, `membros_guarda_dev` e `profiles_guarda_dev` a citam só em comentário dentro do corpo | o censo completo tem 48 funções, não só as do cabeçalho |
| 9 | piso `papel_atual()` 19; `e_admin()` **24**; `pode_escrever()` 4; conjuntos: `empresas_de_admin` 24, `empresas_do_membro` 19, `empresas_de_escrita` 12, `unidades_de_escrita` 6; `perfis_de_colegas` 1; `e_admin_na`/`e_dev_na` 1 cada | piso 19; **`e_admin()` 20** (27 ocorrências); `pode_escrever()` 4; `empresas_de_admin` 24 (= 20 com `e_admin` + as 4 do bucket `backups-import`); `empresas_do_membro` 19; `empresas_de_escrita` 12; `unidades_de_escrita` 6; `perfis_de_colegas` 1; `e_admin_na` 1; `e_dev_na` 1; `pode_ler_arquivo_termo` 1; `pode_escrever_arquivo_termo` 3; `auth.uid` 1. Total 62, 55 com função de conjunto. **Nenhuma policy cita `membros`, `plataforma_admins` ou `e_plataforma` direto** | `e_admin` em **20**, não 24 |
| 10 | `perfis_de_colegas()` = membros das `empresas_do_membro()` | idem. Inclui memberships **inativas** e perfis **arquivados** da empresa: o histórico mostra o nome de colega desligado | a regra do perfil de plataforma arquivado segue esta (decisão 3) |
| 11 | a trava em 3 camadas conta o mesmo conjunto (`'admin','dev'`) | idem: `existe_outro_admin_ativo(p_excluindo, p_escopo DEFAULT NULL)` (SQL, 0 dependentes em `pg_depend`); `eAdminAtivo` (`validators/admin.ts:169`, nível ≥ admin); `idsDeAdminsAtivos` (`queries/admin.ts:90`, `.in('papel',['admin','dev'])`). Os 3 chamadores SQL (`definir_papel_usuario`, `definir_status_usuario`, `apagar_usuario`) passam sempre `p_empresa`. Os chamadores com 1 argumento ou NULL estão só em teste e em script: `cargo_dev.sql` (4 com 1 argumento + 2 com NULL), `cargo_equivalencia.sql` (3) e `conta-a-conta.mjs:354` (1) | — |
| 12 | `PAPEIS` é o cargo de navegação e a lista da tela; `exigirDev` lê `papel_na_empresa`; `convite.ts` recusa dev sem ser dev; a paleta cita `'dev'`; o seed e a persona criam as personas | idem. **E o que o cabeçalho não disse: `getOperador` (`src/lib/auth/acesso.ts:190-213`) lê `membros` DIRETO, na empresa legada.** Sem a membership, ele devolve `null` e o layout manda para `/login?erro=acesso-desativado`. **O app de hoje expulsa a plataforma no instante da contração.** `scripts/smoke/persona.ts` só cria o admin do smoke (não é dev). A persona dev do seed é `seed.dev`: nasce `admin` e é promovida a dev à mão no SQL (`sqlPromocaoManual`) | **o maior achado**: a janela da contração passa a ser de 12 h (decisão 7), e o `getOperador` entra na Frente D |
| 13 | fim da F69: 292 arquivos · 9.376 casos; 71 roteiros · 1.509 asserções; injetor 217/217, quarentena 2; 133 funções, 81 definer, 2 por `anon` | 133 · 81 · 2 (medido nos dois bancos). Testes, roteiros e injetor **não foram rodados nesta run**: são os números do RELATORIO-F69 §14, a remedir na execução | — |
| 14 | a régua da lista de usuários: n 14, `bfa107a9…` | não remedida (precisa do instrumento da página com a sessão do smoke, na execução). O F69 tem o `k4` (sem último acesso e sem e-mail) estável entre momentos: `2c042470…` | decisão 11 |
| 15 | pendências do Johnny: o cadastro público, as senhas dos gestores, `VIEW_SESSION_SECRET`, as issues #103 e #84, a persona `seed.admin` desativada no ensaio | não remedidas (fora da fase). As 13 checagens de produção estão em `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 57 · detentor_em_estado_sem_dono 1 · nove 0`, iguais à F69. A linha de base em `scripts/smoke/linha-de-base.json` tem `backup_orfao` 10: é o #84 | — |

---

## 2. A tabela-verdade das FUNÇÕES

As 48 funções de `public` que citam algum termo do vocabulário da fase. O censo vem do bloco (2): `membros`, `'dev'`, `papel_atual()`,
`e_plataforma()`, `plataforma_admins`, `empresa_legada()`, `e_admin()`, `pode_escrever()`, as funções de conjunto,
`perfis_de_colegas()`, `papel_na_empresa()`, `e_dev_na()`, `e_admin_na()`, `existe_outro_admin_ativo()` e `operador_filiais`.
A elas se soma 1 função nova.

Como ler as colunas:
- "Hoje" é a resposta para a plataforma, que hoje é membro dev ativo da WAP;
- "Sem membership, sem mudança" é o que aconteceria se a membership saísse e o corpo ficasse como está;
- "Depois" é a resposta com o corpo desta fase.

A **prova** de cada linha é o roteiro `plataforma_sem_membership.sql` (CI, duas empresas fictícias) mais a visão conta a conta nos
bancos (§9), salvo a nota.

### 2.1 As que MUDAM (17 do censo: 16 na expansão + 1 na contração; e 1 nova)

| Função (corpo vigente) | Hoje (plataforma) | Sem membership, sem mudança | Depois | Migration |
|---|---|---|---|---|
| `e_plataforma()` (`0154:53`) | true (a membership dev ativa na legada) | **false** → derruba as 7 que a citam | true por `plataforma_admins` + perfil não arquivado; sem `membros`, sem `empresa_legada()` | `0224` |
| `papel_atual()` (`0188:29`) | `'dev'` | NULL (o piso das 19 leituras fecha) | `'dev'` pelo ramo `e_plataforma()` **primeiro**; senão o cargo mais forte das memberships ativas. Assim `e_admin()` e `pode_escrever()` passam a valer sem mudar | `0225` |
| `empresas_do_membro()` (`0157:43`) | {WAP} | ∅ | ∪ todas as empresas se `e_plataforma()` (`union`, nunca `union all`: a visão `em=1` não muda na expansão) | `0225` |
| `empresas_de_escrita()` (`0157:59`) | {WAP} | ∅ | ∪ todas as empresas; o ramo da membership perde o `'dev'` da lista (`in ('admin','operador')`) | `0225` |
| `empresas_de_admin()` (`0157:76`) | {WAP} | ∅ | ∪ todas as empresas; a membership fica só com `= 'admin'` | `0225` |
| `unidades_de_escrita()` (`0157:93`) | as 6 filiais da WAP (ramo dev/admin) | ∅ | ∪ todas as filiais de todas as empresas, inclusive as desativadas, como o ramo admin; o ramo da membership fica só com `= 'admin'`; o de operador não muda | `0225` |
| `perfis_de_colegas()` (`0221:27`) | os 17 (todos são colegas) | ∅ (ela não lê nem o próprio perfil; e ninguém lê o nome dela) | (1) tudo, se `e_plataforma()`; ∪ (2) os colegas, como hoje; ∪ (3) **todos** os perfis de `plataforma_admins` (arquivados inclusive), se quem chama é membro ativo de alguma empresa | `0226` |
| `existe_outro_admin_ativo(uuid, uuid)` (`0189:51`) | conta a plataforma (`'dev'`) | não conta (sem linha) | **DROP + CREATE sem default**: `p_escopo is not null and exists(… m.empresa_id = p_escopo and m.papel = 'admin' and m.ativo and p.excluido_em is null and m.profile_id <> p_excluindo)`. Escopo NULL dá **false** (falha fechada, decisão 4) | `0227` |
| `exigir_gestao_de(uuid, uuid, papel_usuario)` (`0189:70`) | a plataforma gere tudo, até o cargo dev | alvo plataforma: P0002 "Usuário não encontrado." (a mensagem é enganosa) | 1. "próprio acesso" (como hoje); 2. **alvo em `plataforma_admins`** → 42501, frase nova; 3. **`p_papel_pedido = 'dev'`** → 42501, frase nova; 4. o resto como hoje, menos o `v_toca_dev` | `0228` |
| `vincular_conta(uuid, uuid, papel_usuario, smallint[])` (`0220:49`) | a plataforma vincula conta de plataforma e concede dev | — | `p_papel = 'dev'` → 42501, frase nova; alvo em `plataforma_admins` → 42501 **sempre** (sai o `and not e_plataforma()`) | `0228` |
| `profiles_guarda_dev()` (gatilho, `0158:448`) | protege o perfil dev: "é dev" = `profiles.papel` OU membership dev | deixaria de proteger o perfil da plataforma se a coluna congelada não fosse `'dev'` | "é dev" = `old.papel = 'dev'` OU **`old.id` em `plataforma_admins`** | `0228` |
| `dev_checagens_integridade()` (`0186:123`) | passa (`e_dev_na(legada)`) | recusa | guarda `e_plataforma()` (a mesma frase) | `0229` |
| `ultima_migracao_aplicada()` (`0186:140`) | passa | recusa | guarda `e_plataforma()` | `0229` |
| `checagens_integridade_resumo()` (`0186:83`) | passa (`papel_na_empresa(legada)`) | recusa | `e_plataforma() or exists(select 1 from empresas_do_membro())`; a conta do smoke (consulta da WAP) continua lendo (F55) | `0229` |
| `ledger_de_migracoes()` (`0186:100`) | passa | recusa | a mesma guarda do resumo | `0229` |
| `checagens_integridade_nucleo()` (`0196:35`) | — | — | a peça 7 (`operador_sem_filial`) perde `m.empresa_id = public.empresa_legada() and` e passa a valer em toda empresa. Com uma empresa, o número é o mesmo; as outras 12 peças ficam byte a byte | `0229` |
| `membros_guarda_dev()` (gatilho, `0153:84`) | — | protegeria linhas que não existem mais | reescrito para o mundo contraído: **antes** da janela `estoque.gestao_usuarios`, recusa INSERT e UPDATE de `profile_id` para conta em `plataforma_admins` (42501); o resto do cargo dev passa a ser o CHECK. Fica na **contração** (§8, por causa da ordem do rollback) | `0230` |
| **nova** `plataforma_admins_fora_de_membros()` + gatilho em `plataforma_admins` | — | — | recusa INSERT e UPDATE de `profile_id` em `plataforma_admins` para quem tem membership (o invariante pelo outro lado). `security definer`, `search_path ''`, `revoke all` dos 4 papéis, sem grant (é de gatilho) | `0230` |

Antes do `0230`: 133 funções, 81 definer. Depois: **134 · 82**. Executáveis por `anon` continuam 2. O WARN `authenticated_security_definer_function_executable`
fica em 49: a função nova não é executável por `authenticated` (decisão 13).

### 2.2 As que NÃO mudam (as outras 31 do censo, `handle_new_user` incluído; e `empresa_legada`), com o porquê

| Função | Por que fica |
|---|---|
| `e_admin()`, `pode_escrever()` | só leem `papel_atual()`, que passa a dar `'dev'` à plataforma |
| `papel_na_empresa(uuid)` | o ramo `e_plataforma()` já é o 2º teste (depois da empresa nula, antes da membership); muda só pela `e_plataforma` nova |
| `e_admin_na`, `e_dev_na`, `pode_escrever_na` | derivam de `papel_na_empresa` |
| `pode_escrever_unidade`, `pode_escrever_termo`, `pode_ler_arquivo_termo` | dependem só de `papel_na_empresa`. O ramo dev/admin de `pode_escrever_unidade` ignora vínculo: os 6 vínculos das contas dev **nunca foram usados** |
| `guarda_acervo` | decide pela janela `estoque.dev_destrutivo`; `e_dev`/`e_admin` aparecem só em comentário |
| `apagar_usuario`, `encerrar_sessoes_usuario`, `conferir_troca_de_email` | o alvo plataforma é recusado antes, pela guarda comum (`exigir_gestao_de`); a regra "conta de outra empresa, só a plataforma" (F67) usa `e_plataforma()`. O `v_papel in ('dev','admin')` de `apagar_usuario` vira código morto com o CHECK: fica para a limpeza do backlog |
| `definir_papel_usuario`, `definir_status_usuario` | pedir dev cai na guarda comum (`exigir_gestao_de(…, p_papel)`); a trava muda por dentro de `existe_outro_admin_ativo`; o `in ('dev','admin')` delas vira código morto (backlog) |
| `definir_situacao_na_empresa`, `definir_vinculos_usuario`, `mesmo_escopo_de_gestao` | herdam a guarda comum; não conhecem dev |
| `conta_por_email` | já trata a plataforma por `plataforma_admins` (`alvo_plataforma`) e por `e_plataforma()` (`sou_plataforma`) |
| `contas_da_empresa` | lista os MEMBROS da empresa: as 2 contas saem da lista sozinhas, com a contração (decisão 11) |
| `exigir_dev_para_destruir` | `e_dev_na(p_empresa)`: depois da contração, só a plataforma passa ("dev sou só eu", 13/11-1) |
| `registrar_limpeza_termos_sem_linha` | já decide só por `e_plataforma()` |
| `senha_acesso_criar`/`conferir`/`definir_status`, `senhas_acesso_da_empresa`, `importar_ativos_substituir`, `apagar_ativos_conflito_filiais` | `e_admin_na(p_empresa)` → a plataforma passa por `papel_na_empresa` |
| `operador_filiais_deriva_membership` | já recusa vínculo de quem não é membro (23503): a plataforma não recebe vínculo depois da contração |
| `empresas_com_modelo_de_termo` | **permanente** (decisão 7 do plano); não chama a legada, carrega o literal |
| `empresa_legada` | fica: o seed de domínios, o Storage legado e os roteiros a usam |
| `handle_new_user` | é da F69 (a `0223`); esta fase só exige que ela esteja aplicada |

---

## 3. A tabela-verdade das POLICIES (as 62; nenhuma muda de texto)

As policies não mudam: muda o que as funções que elas chamam respondem. **55** chamam a função de conjunto e o piso na forma
InitPlan (`(select f())`, `= any(array(select f()))`, `in (select … from unidades_de_escrita())`), conferida no catálogo vivo.
**7 são avaliadas por linha, já hoje** (revisão, F10):
- as 3 de escrita de `termos_gerados`, por `pode_escrever_termo(empresa_id, ativo_ids)`;
- as 4 do bucket `termos`, por `pode_ler_arquivo_termo(name)`/`pode_escrever_arquivo_termo(name)`.

Por `papel_na_empresa`, elas chamam `e_plataforma()` por linha. Não é regressão: a `0224` deixa a `e_plataforma()` MAIS barata (sai
o join com `membros` e a legada). A régua da decisão 2 também mede uma delas (decisão 2).

O ramo fica **dentro** da função, então a forma F59 da policy não muda.

| Família (função que decide) | n | Tabelas | A plataforma, hoje → depois | Os outros, hoje → depois |
|---|---|---|---|---|
| piso `papel_atual()` ∧ `empresas_do_membro()` (SELECT "leitura operador") | 19 | anotacoes, ativos, colaboradores, filiais, import_prefixos_patrimonio, import_termos_categoria, import_termos_estado, itens, kits_modelos, lancamentos_item, membros, motivos, movimentacoes, operador_filiais, pendencias_item, relatorios_gerados, termos_gerados, tipos_item, unidades_apelidos | tudo da WAP (membership) → **tudo de toda empresa** (o ramo). Com uma empresa, o mesmo | igual |
| `e_admin()` ∧ `empresas_de_admin()` | 19 | colaboradores (UPDATE), eventos_admin (SELECT), filiais ×3, import_logs ×2, itens ×2, kits_modelos ×3, motivos ×3, tipos_item ×2, unidades_apelidos ×2 | WAP → toda empresa | igual |
| `e_admin()` ∧ `empresas_de_admin()` ∧ `unidades_de_escrita()` | 1 | pendencias_item "admin reabre" | WAP → toda empresa | igual |
| `pode_escrever()` ∧ `empresas_de_escrita()` (INSERT) | 4 | anotacoes, colaboradores, itens, relatorios_gerados | WAP → toda empresa | igual |
| `empresas_de_escrita()` ∧ `unidades_de_escrita()` | 5 | ativos (INSERT, UPDATE), lancamentos_item, movimentacoes (INSERT), pendencias_item "operador resolve" | as 6 filiais da WAP → toda filial de toda empresa | igual |
| `empresas_de_escrita()` ∧ `pode_escrever_termo()` | 3 | termos_gerados (INSERT, UPDATE, DELETE) | WAP → toda empresa | igual |
| `empresas_de_admin()` (Storage `backups-import`) | 4 | storage.objects (+ o ramo legado `caminho_backup_legado ∧ e_admin_na(legada)` na leitura) | WAP → toda empresa | igual |
| `pode_ler_arquivo_termo` / `pode_escrever_arquivo_termo` (Storage `termos`) | 4 | storage.objects | por `papel_na_empresa` → igual (só muda o `e_plataforma`) | igual |
| `perfis_de_colegas()` (SELECT) | 1 | profiles | os 17 → **todos os perfis** | os colegas → **os colegas ∪ os perfis da plataforma** (hoje eles já são colegas: com uma empresa, nada visível muda) |
| `auth.uid()` (UPDATE do próprio) | 1 | profiles | igual | igual |
| `e_dev_na(empresa_legada())` | 1 | `_bkp_relatorios_gerados_f6a` | passa → passa (`papel_na_empresa` → `e_plataforma`) | igual (0) |
| **total** | **62** | 55 com função de conjunto | | |

Prova: o md5 de `qual`/`with_check` das 62 igual antes e depois, byte a byte (`4b479600…` hoje, nos dois bancos); a visão conta a
conta (§9) com divergência 0; e, no CI, cada família por amostra de tabela no roteiro novo (decisão 14).

---

## 4. A tabela-verdade do APP

| Ponto | Hoje | O que muda | Por quê |
|---|---|---|---|
| **`getOperador`** (`auth/acesso.ts:190-213`) | lê `membros` na legada; sem membership → `null` → `/login?erro=acesso-desativado`; vínculos por `membro.id`; filiais ativas sem filtro de empresa (`:241`) | o cargo vem de `papel_na_empresa(empresaDaOperacao())`, a MESMA fonte de `lerPapel`/`exigirDev`; a membership só é lida para os vínculos de quem não é dev/admin; as filiais do escopo ficam restritas a `empresaDaOperacao()` | sem isso, a plataforma é expulsa do app na contração. É a única dependência do app de hoje na membership da conta logada. A catraca de `acesso.ts` muda de contagem (legada 1→0, operação 1→2) no mesmo commit |
| a trava, 2ª camada: `eAdminAtivo` (`validators/admin.ts:169`) | nível ≥ admin (conta dev) | `papel === 'admin' && ativo` | decisão 4. O comentário `:113-137` ("MSG_ULTIMO_ADMIN inalcançável") fica falso: o autor-plataforma não está na lista. Reescrevê-lo, junto do teste "o caso REAL da action" |
| a trava, 3ª camada: `idsDeAdminsAtivos` (`queries/admin.ts:90`) | `.in('papel', ['admin','dev'])` | `.eq('papel', 'admin')` | decisão 4; o comentário `:85-89` diz "a forma muda na F69B" |
| os cargos concedíveis (tela) | `cargo-e-filiais.tsx:72`: `PAPEIS.filter(p => autorEDev \|\| !eDev(p) \|\| p === papel)` | uma lista nova `CARGOS_CONCEDIVEIS` (`papeis.ts`) = `PAPEIS` sem `'dev'`; o seletor usa só ela; sai o `autorEDev` do `CargoEFiliais` | decisão 12 |
| as formas Zod (`validators/admin.ts:30`) | `papelSchema = z.enum(Constants…papel_usuario)` em `convidarUsuarioSchema` e `editarUsuarioSchema` | `z.enum(CARGOS_CONCEDIVEIS, { error: <a frase 2 da decisão 5> })` nos dois. Sem o `error`, um pedido forjado com `'dev'` recebe a mensagem padrão do Zod 4, em inglês. O `if (eDev(papel) && !eDev(aut.papel))` de `actions/admin.ts:144` vira código morto e sai (revisão, A4) | o banco recusa; a forma diz antes, em pt-BR |
| a tabela de usuários (`usuarios-tabela.tsx`), na JANELA | durante as 12 h entre o deploy e a contração, as 2 contas ainda são membros (`'dev'`). Para quem é dev, a linha da outra conta de plataforma tem Editar habilitado, e o Select sai VAZIO (o `p === papel` sumiu) | linha com cargo `'dev'` = ações desabilitadas para TODOS, com o aviso "conta do suporte do sistema" (o banco já recusa o alvo plataforma desde a `0228`) | revisão, R15/A3 |
| `MSG_CONTA_DA_PLATAFORMA` (`convite.ts:130`, convite; `:154`, `decidirLinkDeAcesso`, o link de recuperação) | "só a plataforma gera acesso para ela" | troca pela frase 1 da decisão 5 nos dois pontos. A frase velha se contradiria mostrada à própria plataforma (revisão, A5) | — |
| o convite (`auth/convite.ts:119`; `actions/admin.ts:144`) | pedir dev sendo dev passa | pedir dev **sempre** recusa (a plataforma inclusive); a conta de plataforma como alvo recusa **sempre** (sai o `&& !souPlataforma` de `:130`/`:154`) | decisão 5; o banco é a autoridade, o app dá a mensagem |
| `PAPEIS`, `PAPEL_ROTULO`, `FORCA`, `exigirDev`, `/dev`, a paleta, o cabeçalho, a barra | `'dev'` = cargo de navegação | **não mudam**; `PAPEL_DESCRICAO.dev` é reescrita ("cargo do suporte do sistema; não se concede") | a plataforma navega como `'dev'` (o glossário da ajuda continua com 4 cargos — os testes exigem `== PAPEIS`) |
| a lista de usuários (`listarUsuarios`, `montar-lista-usuarios.ts:76`, `admin/usuarios/page.tsx:88-93`) | as 2 contas aparecem como "Desenvolvedor" | **sem mudança de código**: saem sozinhas (não são membros); "N com acesso ativo" cai 2; o aviso do Auth não muda | decisão 11 |
| os mapas de erro (`actions/erros.ts`, `supabase/erros-do-banco.ts`) | as frases do dev por trecho | + os 3 trechos da decisão 5 (`conta do suporte do sistema`, `não se concede a usuários`, `não pode ser membro de uma empresa`), substrings EXATAS das frases do banco, antes do genérico de 42501 (`actions/erros.ts:473`); os trechos antigos ficam (rollback) | o app mostra a frase do banco; `erros-do-banco-sql.test.ts` exige corpo vivo para cada trecho (revisão, F7) |
| `rpc.ts` (os mapas `ESCALARES_ANULAVEIS`/`ARGUMENTOS_ANULAVEIS`/`COLUNAS_DE_RETORNO_ANULAVEIS`) | o motivo de `papel_na_empresa` (`:194`, "nem a plataforma") e as evidências de `papel_atual` (`and m.ativo`) e de outras funções recriadas | cada entrada que aponta corpo RECRIADO nesta fase (`papel_atual` e os conjuntos, se mapeados) tem a evidência reapontada para o corpo novo, e o motivo reescrito ("NULL sem membership ativa" deixa de valer para a plataforma); `rpc-mapas-sql.test.ts` confere contra o corpo vivo (revisão, A6) | coerência do mapa |
| a ajuda (`usuarios-e-senhas.ts:61,84,142,143,145,175,213,231,322-326`; `acesso-e-sessoes.ts:57,109,121`) | diz que o Desenvolvedor concede o cargo, que há linhas dev na tabela, e (`:145`) que **o dev conta na trava do último administrador**; a tabela de erros (`:322-326`) cita a recusa velha | reescrita em linguagem de operador: o cargo é do suporte do sistema e não se concede; as contas do suporte não aparecem na lista; **a trava conta só o Administrador da empresa, e o suporte do sistema não conta** (a 01/12-5, a 4ª mudança do registry) (revisão, A2/F9) | os `toContain` dos testes de ajuda são conferidos linha a linha antes de mexer |
| `scripts/perf/conta-a-conta.mjs:354` e o `devMaisAntigo()` do script de errata | o modo F67 chama `existe_outro_admin_ativo` com 1 argumento; a errata procura "um perfil dev ativo" pela membership dev na legada | o modo F67 passa a 2 argumentos (`p_escopo` = a empresa legada, explícita) ou é declarado histórico, com o porquê; a errata procura o autor em `plataforma_admins` (revisão, A7/R14) | com a `0227` sem default, o 1 argumento dá 42883; depois da contração não existe membership dev |
| o seed (`scripts/seed.ts`: `:1209-1252`, `:1420-1490`, `:1509`, `:1734-1747`, `:1802`) | `seed.dev` nasce `admin` e é promovida a dev à mão (`sqlPromocaoManual`) | `seed.dev` nasce **plataforma**: conta + `plataforma_admins`, sem `membros`, sem `operador_filiais`; sai a promoção manual | decisão 10 |
| `scripts/smoke/persona.ts` | cria só o admin do smoke (não é dev) | **não muda** | o cabeçalho supunha uma persona dev ali; não existe |
| `superficie-admin.test.ts`, `fronteira-admin.test.ts`, `rpc-unica-porta.test.ts` | fixam o censo do service role e as relações lidas | não mudam de estrutura; só a frase de motivo que cita a F69, se o código mudar | a troca `.in`→`.eq` não muda relação |
| `empresa-legada-catraca.test.ts` | catraca TS (24 arquivos) | a linha de `acesso.ts` muda (getOperador); nenhum uso novo sem destino | a catraca SQL nova é outra trava (§5) |
| as fotos | — | prévia estática com fixtures fictícias (molde `scripts/design/previa-f61.tsx`/`previa-f69.tsx`), **não** `capturar.mjs`: ele não faz login e `/admin/usuarios` redireciona | o seletor com 4 → 3 cargos; 3 larguras × 2 temas |

---

## 5. A tabela-verdade das TRAVAS

Medido por leitura estática do commit `d4e8f8f1`: nenhum roteiro foi rodado nesta run. As contagens de asserções são por grep
(`✓` e `assert_zero_de(`), aproximadas.

| Trava | Hoje exige | Depois exige | Contagem / onde |
|---|---|---|---|
| **nova** `supabase/tests/plataforma_sem_membership.sql` | — | a decisão 14 inteira. Nasce VERMELHA (Frente B) e fica verde com a `0224`–`0230` | ≥ 1 por família da §3, + trava, + recusas, + nulo |
| **nova** catraca da legada, mesa (`src/lib/validators/legada-no-sql.test.ts`) | — | pelo `corpo-vigente.mjs`, sem comentário: o conjunto das funções que **chamam** `empresa_legada(` = `CHAMAM_A_LEGADA` (vazia) e o das que carregam o **literal** = `CARREGAM_O_LITERAL`; reprova nos dois sentidos | hoje reprova com **7** nomes (no disco a `0223` já tirou o `handle_new_user`) |
| **nova** catraca da legada, catálogo no CI (bloco novo em `definer_sem_tenant.sql`, ao lado da 4b) | — | `pg_temp.sql_so_codigo(prosrc) ~ '\mempresa_legada\s*\('` em TODA função de `public` (fora da própria declaração) = ∅; o literal só nas 2 permanentes; sabotagem com uma função fictícia | hoje reprova com 7 |
| **nova** as três camadas da trava (mesa) | — | `existe_outro_admin_ativo` (pelo corpo vigente), `eAdminAtivo` e `idsDeAdminsAtivos` (pelo texto) contam `{'admin'}`; nenhuma cita `'dev'` nem a plataforma | hoje reprova (as três contam dev) |
| **nova** os cargos concedíveis (mesa) | — | `CARGOS_CONCEDIVEIS` = `PAPEIS` sem `'dev'`; o `CargoEFiliais`, o `papelSchema` do convite e da edição e o `decidirConvite` usam só ela; `PAPEIS` continua com `'dev'` | hoje reprova |
| `_asserts.sql` (`plantar_cargo`/`plantar_status`) | `plantar_cargo(x,'dev')` planta a membership dev com a janela | ganha `pg_temp.plantar_plataforma(pessoa)` (`plataforma_admins`, sem membership); o ramo dev sai de `plantar_cargo` | **18** chamadas literais `plantar_cargo(x,'dev')` em **11** roteiros; só 5 já pareadas com `plataforma_admins`. Com o CHECK da `0230` na cadeia, **todas** quebram no setup |
| `cargo_dev.sql` (73 ✓) | o dev como membro: 61 das 73 dependem disso | reescrito para a plataforma: 1a-1h/3d = a plataforma opera como dev; 3a/3b = conceder ou rebaixar dev por RPC é recusado; a seção 2 = o admin e o service role não mexem na conta de plataforma (por `plataforma_admins`); 5d = a plataforma NÃO conta; **7f inverte** (escopo nulo dava true; passa a dar **false**, declarado aqui, antes da migration); 7e (1 argumento) sai, pois sem o default a chamada não existe | 16 mutações apontam rótulos dele (`derruba`) |
| `cargo_por_empresa.sql` (3 ✓ + 13 `assert_zero_de`) | `k_plataforma` membro dev + `plataforma_admins`; `k_dev_a` dev só de A | `k_plataforma` só em `plataforma_admins`; `k_dev_a` vira admin de A; células novas (`papel_atual` da plataforma pelo ramo; a plataforma arquivada → ∅) | 67 células, 14 da plataforma, 4 de `k_dev_a` |
| `cargo_equivalencia.sql` (a grade F61→F62) | 4 cargos × ativo × arquivado × vínculo; 1 argumento em 3 chamadas | a linha dev sai da grade, com a **declaração** de que o contrato mudou na F69B (prova histórica; a mesa `cargo-em-membros.test.ts:289` não muda); 2 argumentos | 32 → 24 pessoas; 5 mutações |
| `identidade_por_empresa.sql` (36 ✓) | `k_plataforma` dev em A; `k_dev_a`/`k_dev_b`; I20 "o dev conta"; I13b "a plataforma VINCULA conta de plataforma"; I23 "o admin de B lê 0 perfis de A"; `k_plat_b` em `plataforma_admins` sem membership (hoje NÃO é plataforma, porque a `e_plataforma` exige a membership) | `k_plataforma` só em `plataforma_admins`; I20 = a plataforma NÃO conta, e o admin único trava; I12 recusa `'dev'`; **I13b inverte** (a plataforma também recebe 42501, `0228`); **I23 muda** (`v_n` conta só quem não é plataforma, e entra a célula "o admin de B lê `k_plataforma`", o ramo 3); **`k_plat_b` vira plataforma de verdade** com a `e_plataforma` nova (revisão, R10). Cada asserção que muda de forma é declarada no relatório | 12 mutações |
| `acesso-cargo.test.ts` (o harness) | o client falso só tem `auth` e `from`; as filiais do fixture não têm `empresa_id` | o harness é **reformado**: `rpc` no client falso (`papel_na_empresa`), `empresa_id` nas filiais do fixture. Não são só 2 casos novos (revisão, A1) | a grade de 48 refeita sobre o harness novo |
| `isolamento_tenant.sql` (14 ✓ + 37 `assert_zero_de`) | 9a: `empresas_do_membro()` da plataforma = {A}, pela membership | **9a passa a {A,B}**; +9b/9d da plataforma (todas as empresas e filiais); 10k/10l com `k_dev_a` → admin de A | 11 mutações (`f62-e-plataforma-…`[9f] e as dos conjuntos) |
| 7 roteiros com um dev-membro como ator (`conflito_filiais`, `dev_destrutivo`, `f36_detentor`, `integridade_alarme`, `storage_por_empresa`, `escrita_por_empresa`, `f62_rollback`) | `plantar_cargo(k_dev,'dev')` | `plantar_plataforma`; `f62_rollback.sql:91` planta conforme o estado da cadeia (roda ANTES do `F69B-desfaz`) | 7 pontos |
| `ledger_de_migracoes.sql` (6 ✓), `integridade_alarme.sql` (40 `assert_zero_de`) | um operador; um dev-membro em b1 | + a plataforma sem membership lê o resumo, o ledger e `dev_checagens`; o admin recebe 42501 em `dev_checagens`; o núcleo mede `operador_sem_filial` em B | — |
| `kit_motivo_da_empresa.sql` C8a | o md5 de cada peça do núcleo, a 7 = `0f9ab464…` | o md5 novo da peça 7; as outras 12 byte a byte | 1 constante |
| `integridade_tenant.sql` L4 | `04ec3c22…`, 45 funções fora da lista de exclusão | +**8** nomes nas duas listas `not in`: os 7 recriados que faltam (`e_plataforma`, `empresas_do_membro`, `empresas_de_escrita`, `empresas_de_admin`, `unidades_de_escrita`, `membros_guarda_dev`, `profiles_guarda_dev`) **e a função NOVA** `plataforma_admins_fora_de_membros`. As fases anteriores sempre puseram as funções novas na lista: sem ela, o conjunto incluiria uma função que não existia no "antes" (revisão, R05). A constante é medida no CI na cadeia SEM a fase | 45 → **38** funções · medida no CI (run 47364585969): `cede7290…`, a mesma da mesa com e sem a F69B |
| `scripts/smoke/cobertura.test.mts` (`:171-178`) | o arquivo vigente do núcleo = `0196_backup_orfao_duas_formas.sql` | `0229_observabilidade_sem_legada.sql`, no mesmo commit da `0229` (revisão, R09) | 1 asserção |
| `migrations-f38.test.ts` `REMOCOES_AUTORIZADAS` | lista os drops nominais desde a F68B | `'0227': ['existe_outro_admin_ativo']` (ela não é intocável, mas a convenção lista todo drop — revisão, R15) | 1 entrada |
| `catalogo_secdef.sql` (`k_secdef`, 81 nomes) | os 81 definer, nos dois sentidos, com a ACL | +1 nome (`plataforma_admins_fora_de_membros`); o DROP + CREATE de `existe_outro_admin_ativo` refaz a ACL (o aviso 6c) | 81 → **82** |
| `catalogo_policies.sql` | as 62 por nome e pela FORMA do predicado (`k_piso_papel` 19, `k_piso_colegas` = `profiles`, 6a-ter com o predicado EXATO de `profiles`) | **não muda**: nenhuma policy muda de texto | 62 |
| `seguranca_catalogo.sql` | RLS, invoker nas views, grants, EXECUTE revogado nos gatilhos | + o gatilho novo com EXECUTE revogado | — |
| `definer_sem_tenant.sql` (`k_escopo_ok`) | as definer com parâmetro de cliente se defendem | sem nome novo com parâmetro de cliente (a função nova é de gatilho); + o bloco da catraca | universo de hoje = ⟨medir no CI⟩ |
| `migrations-f38.test.ts` | `DA_F38` até a `0223`; `RECRIACOES_AUTORIZADAS` exaustiva por migration | + `0224`–`0230` em `DA_F38`; uma entrada por migration com EXATAMENTE as funções que ela recria (§8) | 7 entradas |
| os 12 roteiros de rollback `f6*_rollback.sql` | `\ir ../rollback/F69-desfaz.sql` (18 linhas) | o `\ir` das DUAS partes (`F69B-1-desfaz-contracao.sql`, `F69B-2-desfaz-expansao.sql`) ANTES de cada uma, e a reaplicação estendida até a `0230` (decisão 16, R4) | 18 pontos + `rollback-f67b/f68/f68b/f69.test.ts` (que contam as ocorrências) |
| **novo** `f69b_rollback.sql` + `rollback-f69b.test.ts` | — | o ciclo aplicar → desfazer → reaplicar com DADO plantado (2 plataformas, 2 memberships dev, os vínculos), a impressão do catálogo de antes da `0224`, a idempotência, o encadeamento com o `F69-desfaz` | — |
| o injetor (`mutacoes.mjs`, teto 217 "sem folga", quarentena 2) | — | **Recontado pela revisão (R04): 27** mutações reescrevem funções recriadas aqui (as 18 do censo + as 3 de `exigir_gestao_de`, as 4 de `vincular_conta`, `f62-guarda-de-profiles-esquece-a-membership` e 1 de `existe_outro_admin_ativo`); **15** usam `mutarFuncaoSemReplace` (as 8 abaixo + as 3 de `exigir_gestao_de` + as 4 de `vincular_conta`). O inventário item a item, com o destino de cada uma (reapontar o trecho, trocar SR por MF, ou retirar com o porquê), é o 1º passo do commit de cada migration. O censo original dizia: **18** mutações reescrevem funções recriadas aqui. **3** perdem o trecho literal e derrubam o IMPORT do catálogo inteiro (`:1370`, `:3670`, `:2281`). **8** usam `mutarFuncaoSemReplace` e quebram com `create or replace` (`:2544`, `:2559`, `:2574`, `:2589`, `:2604`, `:2714`, `:4430`, `:4528`). Mais 2 âncoras do `papel_atual` (`:2619`, `:2634`). Tudo no MESMO commit da migration que as muda; + as novas da decisão 15; teto 217 → N exato | 217 · 2 |
| `db:types:diff` | por NOME | não vê a perda do default: `database.ts:2051` (`p_escopo?`) é ajustado à mão e conferido pelo MCP (o md5 do bloco) | — |
| `classificar-migration.mjs` | DESTRUTIVA = delete…; o par de backup canônico só antes de UPDATE/upsert/merge | **não muda** (afrouxar é proibido). A `0230` usa a forma CTE de um comando só (decisão 9), conferida por `conferirMigration` na mesa + um teste de mesa da forma da `0230` | censo: 222 = ADITIVA 203 · BACKFILL 11 · DESTRUTIVA 3 · ILEGÍVEL 5 |
| `acesso-cargo.test.ts` (grade de 48) | `:119` "sem membership na legada → null" | + "plataforma com membership → dev" e "plataforma sem membership → dev, as filiais ativas da empresa da operação"; o `:119` continua para quem não é plataforma | — |
| `empresa-legada-catraca.test.ts` | `acesso.ts`: legada 1, operação 1 | `acesso.ts`: legada 0, operação 2 (o `getOperador`) | 1 linha |
| `validators/admin.test.ts` (66) | "um DEV ativo conta como administrador" (`:218`) | inverte: "um dev NÃO conta"; o comentário e "o caso REAL da action" são reescritos | 26 casos nas 3 funções da trava |
| `convite.test.ts` (35), `papeis.test.ts` (41), `actions/admin.test.ts` (12) | pedir dev sendo dev passa | pedir dev sempre recusa; `CARGOS_CONCEDIVEIS`; o texto da recusa | — |

---

## 6. O que fica com a ficha e o que esta ordem muda

**A ficha (`PLANO-MULTIEMPRESA.md` §7, F69B) deixou três coisas em aberto. As decisões do Johnny fecham as três:**
- o conjunto da plataforma ("todas as empresas, ou nenhuma até a F70") → **todas, como dev** (01/12-4);
- a plataforma na trava do último administrador ("conta ou não conta") → **não conta**, só o `admin` da empresa (01/12-5);
- o nome da plataforma na leitura de perfis ("policy/extensão de `perfis_de_colegas()` ou autoria por outro caminho") → **legível por todo membro ativo**, dentro de `perfis_de_colegas()` (01/12-6).

**O que a ordem acrescenta à ficha** (a ordem pede que seja declarado):
- o cargo dev fora da gestão por empresa: a lista concedível na tela, o convite, a edição e as RPCs recusam `'dev'`; o CHECK em `membros`;
- a recusa estrutural de membership para conta de plataforma: o gatilho em `membros` e o simétrico em `plataforma_admins`;
- a simulação da contração em produção, numa transação desfeita;
- a régua da lista de usuários "a de antes menos 2".

**O que a medição desta run acrescenta à ordem:**
- o `getOperador` lê `membros`: o app de hoje expulsa a plataforma na contração (fato 12). Daí a janela de 12 h (decisão 7) e o `getOperador` na Frente D;
- `empresas_com_modelo_de_termo` não chama a legada, carrega o literal (fato 6): a catraca tem dois predicados;
- `e_admin()` decide 20 policies, não 24 (fato 9);
- `termos_gerados` tem 2 colunas de autoria (fato 5);
- `scripts/smoke/persona.ts` não cria persona dev: a única persona dev é a `seed.dev` do `scripts/seed.ts`;
- `capturar.mjs` não serve para fotografar `/admin/usuarios`: as fotos saem da prévia estática;
- `backups_migration` está vazia nos dois bancos, e nenhuma migration da cadeia jamais gravou par: os pares da contração são os
  primeiros. O classificador reprova o bloco canônico antes de um DELETE, daí a forma CTE (decisão 9);
- `plantar_cargo(x,'dev')` aparece 18 vezes em 11 roteiros: com o CHECK da `0230` na cadeia do CI, todos quebram no setup. A
  Frente E tem de trocá-los por `plantar_plataforma`;
- o estado "expansão" (a membership dev ainda lá) é provado no CI dentro da transação do roteiro: a parte 1 do rollback (`F69B-1-desfaz-contracao.sql`, decisão 16)
  tira o CHECK e devolve a guarda, `plantar_cargo` planta a membership dev da plataforma, e a visão tem de sair igual com e sem
  ela;
- a ordem chama `existe_outro_admin_ativo` de "as RPCs de conta". O censo mostra que `profiles_guarda_dev` e `exigir_gestao_de`
  também protegem a plataforma por membership/coluna congelada, e eles entram na `0228`.

**A ficha diz "as 7 funções de observabilidade".** O nome engloba `e_plataforma` e `existe_outro_admin_ativo`, que são de identidade e
de trava. Este plano as trata cada uma na sua migration (`0224`, `0227`). As de observabilidade propriamente são 5 (`0229`).

---

## 7. O desenho — as vinte decisões

**1. A forma da plataforma.** `e_plataforma()` = `exists (plataforma_admins pa join profiles p on p.id = pa.profile_id where
pa.profile_id = (select auth.uid()) and p.excluido_em is null)`: SQL, stable, definer, `search_path ''`, os grants de hoje. A linha
`where pa.profile_id = (select auth.uid())` fica idêntica, porque é a âncora da mutação `f62-e-plataforma-responde-por-qualquer-um`.

*Como a plataforma "sai":* só por migration ou pelo SQL do painel, nunca por tela. **Arquivar o perfil** (`excluido_em`) é o
caminho normal: tira o acesso e mantém a linha em `plataforma_admins`, logo o nome continua legível no histórico (decisão 3). Apagar
a linha de `plataforma_admins` tira o acesso E o nome, e só se faz junto com uma membership nova, se a conta voltar a ser de empresa.
O caso "desativado" (`m.ativo`) deixa de existir para a plataforma.

*O ban do Auth* impede o login e não muda a resposta da função.

*As 7 que citam `e_plataforma()` continuam certas com a forma nova:*
- `papel_na_empresa`: o 2º teste não muda;
- `apagar_usuario`, `encerrar_sessoes_usuario`, `conferir_troca_de_email`: a regra "conta de outra empresa, só a plataforma" fica a mesma;
- `registrar_limpeza_termos_sem_linha`: só a plataforma;
- `conta_por_email`: devolve `sou_plataforma`;
- `vincular_conta`: muda (decisão 5).

**2. O ramo da plataforma no piso e nos conjuntos (01/12-4).** O piso `papel_atual()` passa a ser
`case when public.e_plataforma() then 'dev' else (a membership mais forte, como hoje) end`. Os três conjuntos de empresa ganham
`union select e.id from public.empresas e where public.e_plataforma()`. `unidades_de_escrita()` ganha
`union select f.empresa_id, f.id from public.filiais f where public.e_plataforma()`.

Nas listas de cargo do ramo da membership sai o `'dev'` (`= 'admin'` e `in ('admin','operador')`). Com isso o ramo da plataforma
**carrega o peso já na expansão**: a sabotagem B derruba o roteiro mesmo com a membership dev ainda no lugar. A troca é inerte nos
bancos vivos, onde `dev_fora_da_plataforma` = 0 nos dois. Com `papel_atual()` dando `'dev'`, `e_admin()` e `pode_escrever()` valem sem
mudar de corpo.

*A forma F59.* O ramo `where public.e_plataforma()` não tem coluna, então é um filtro pseudoconstante (One-Time Filter): ele é avaliado
uma vez por execução da função, e a função, uma vez por statement (InitPlan, a forma das 62 policies, conferida no catálogo). O custo
novo para o membro comum é 1 chamada a `e_plataforma()` (2 PKs) por InitPlan.

*A régua, escrita ANTES de medir.* Ela é medida com `scripts/perf/medir-rls.mjs` (F0 piso e F4 conjunção), no ensaio e depois em
produção, com a identidade de um membro comum:
- a forma do plano não muda: o mesmo número de InitPlan e nenhum SubPlan por linha;
- o tempo de execução p50 fica dentro de +20% **ou** +0,5 ms, o que for maior. A memória F66 registra o p95 com N=11 como ruído, então
  não se usa o p95.

Divergiu: mede-se de novo; persistindo, bloqueio. A régua também cobre uma das 7 policies avaliadas por linha (a listagem do
bucket `termos` ou um UPDATE de `termos_gerados`): ali o custo por linha tem de CAIR ou ficar igual, porque a `e_plataforma` perde
o join com `membros` (revisão, F10).

**3. O nome da plataforma (01/12-6).** `perfis_de_colegas()` passa a ter três ramos em `union`:
- (1) `select p.id from profiles p where e_plataforma()`, ou seja, para a plataforma, **todos** os perfis;
- (2) os colegas, exatamente como hoje;
- (3) `select pa.profile_id from plataforma_admins pa where exists (select 1 from public.empresas_do_membro())`, ou seja, os perfis da
  plataforma para quem é membro ativo de alguma empresa.

*O perfil de plataforma arquivado CONTINUA legível.* Os colegas arquivados já são legíveis hoje (o ramo 2 inclui memberships inativas e
perfis arquivados), e o histórico precisa continuar mostrando quem fez. Por isso o ramo 3 não filtra `excluido_em`. Quem não é membro
ativo de nenhuma empresa (desativado, sem membership) continua lendo zero.

*Prova.* A visão conta a conta tem `ileg` = 0 para toda conta, antes, depois da expansão, na simulação e depois da contração. No CI, um
membro de A lê o nome da plataforma e não lê perfil de B.

**4. A trava do último administrador (01/12-5).** `existe_outro_admin_ativo(p_excluindo uuid, p_escopo uuid)` volta **sem default**, por
DROP + CREATE na mesma migration: o `create or replace` não tira default, erro "cannot remove parameter defaults from existing function"
(`pg_proc.c`, REL_17). Os grants são refeitos (`revoke all … from public, anon, authenticated, service_role`; sem grant, como hoje) e o
`comment` também.

*O corpo:* `select p_escopo is not null and exists (… m.empresa_id = p_escopo and m.papel = 'admin' and m.ativo and
p.excluido_em is null and m.profile_id <> p_excluindo)`. Não conta `'dev'` nem a plataforma (que não é membro). "Conta viva" = perfil
não arquivado, o mesmo conjunto que as duas camadas do app conseguem ver. O `auth.users` fica de fora para as três camadas contarem
igual.

*O NULL:* escopo NULL dá **false**, nunca NULL. Um NULL faria o `if … and not existe_outro_admin_ativo(…) then raise` dos chamadores
falhar ABERTO; com false, o chamador **recusa** (falha fechada). A mensagem pt-BR que o operador veria é a do chamador, mas nas três RPCs
a guarda comum recusa a empresa nula antes, com "Informe a empresa da operação.". O roteiro prova os dois níveis.

*Sem janela:* o DROP + CREATE + grants vão numa transação (o `apply_migration` é uma transação com o ledger, medido na F63). Os
chamadores são plpgsql e resolvem pelo nome na execução, então nenhum fica quebrado depois do commit. Não há dependente em `pg_depend`
(0, medido).

*As três camadas no mesmo commit:* `eAdminAtivo` = `papel === 'admin' && ativo` e `idsDeAdminsAtivos` com `.eq('papel','admin')`. A
WAP tem 2 admins ativos com conta viva: rebaixar um passa, o segundo trava. Hoje as 2 contas dev contavam; elas deixam de contar
(supera a 12/11-3). A mensagem "do sistema" (melhor "da empresa") fica como está: trocá-la recriaria 3 RPCs (backlog).

**5. O cargo dev fora da gestão por empresa.** Dev = plataforma, concedida só por migration. O que muda:
- `exigir_gestao_de`: alvo em `plataforma_admins` → 42501 "Esta é uma conta do suporte do sistema: ela não é gerida por uma empresa.",
  testado depois do "próprio acesso" e antes do "Usuário não encontrado.". `p_papel_pedido = 'dev'` → 42501 "O cargo Desenvolvedor não
  se concede a usuários de uma empresa.";
- `vincular_conta`: as duas frases;
- `definir_papel_usuario`: herda pela guarda comum.

*O banco recusa membership NOVA para conta de plataforma:* gatilho, porque CHECK não lê outra tabela (manual do PG 17,
"ddl-constraints"). Vai no `membros_guarda_dev` reescrito, **antes** do `return` da janela, e no gatilho simétrico em
`plataforma_admins`, para o invariante não reabrir pelo outro lado.

*`membros` sem cargo dev:* `alter table public.membros add constraint membros_sem_cargo_dev check (papel <> 'dev')`, validado na tabela
já limpa (CHECK direto: tabela pequena, scan curto).

*As frases literais, fixadas aqui para o banco e o mapa de erros casarem* (revisão, F7). O app casa por substring (`casa()`), e
`erros-do-banco-sql.test.ts` reprova trecho sem corpo vivo. Os trechos do mapa (`actions/erros.ts`, `supabase/erros-do-banco.ts`)
são substrings EXATAS destas, e os ramos ficam antes do genérico de 42501 (`actions/erros.ts:473`):
1. `exigir_gestao_de`/`vincular_conta`, o alvo é plataforma: **"Esta é uma conta do suporte do sistema: ela não é gerida por uma
   empresa."** (o trecho: `conta do suporte do sistema`);
2. o cargo dev pedido: **"O cargo Desenvolvedor não se concede a usuários de uma empresa."** (`não se concede a usuários`);
3. o gatilho de `membros`: **"A conta do suporte do sistema não pode ser membro de uma empresa."** (`não pode ser membro de uma
   empresa`);
4. o gatilho de `plataforma_admins`: **"Esta conta é membro de uma empresa: tire a membership antes de torná-la do suporte do
   sistema."**. Só migration o alcança, então não entra no mapa.

*A corrida entre os dois gatilhos* (revisão, F12, write-skew): uma transação insere a membership de X enquanto outra insere X em
`plataforma_admins`. Cada gatilho olha a outra tabela sem ver o não commitado. Os dois gatilhos fazem
`perform pg_advisory_xact_lock(hashtext('plataforma_membership'), hashtext(<profile_id>::text))` antes de checar (o idioma de
`conta_vinculos`, `0220`). Duas sessões não cabem no runner: a decisão fica registrada.

*`plataforma_admins` continua com DML para o service role* (revisão, F13). Depois da F69B, ela é a ÚNICA fonte do acesso do
Johnny. *Escolha:* NÃO revogar nesta fase. O `scripts/seed.ts` cria a persona de plataforma pelo client administrativo (decisão 10)
no banco local, e a guarda anti-produção do seed o mantém fora dos bancos vivos. Nenhum caminho de `src/` toca a tabela, e
`fronteira-admin.test.ts` a mantém fora da allow-list (conferir na execução). O RUNBOOK (Anexo F69B) diz que conceder ou tirar a
plataforma é só por migration. A receita de arquivar o perfil da plataforma pelo SQL abre `estoque.gestao_usuarios` dentro de um
`do`, porque o `profiles_guarda_dev` novo recusa mudar `excluido_em` fora da janela. *Backlog:* revogar o DML do service role
quando o seed passar a escrever pela conexão SQL.

*`profiles_guarda_dev`* protege o perfil da plataforma por `plataforma_admins` (decisão da §2.1). A regra "ninguém age sobre o próprio
acesso" continua no 1º teste da guarda comum. O enum `papel_usuario` fica como está.

*Onde mora cada guarda (expansão × contração):*
- as recusas por RPC e o `profiles_guarda_dev` vão na **expansão** (`0228`);
- o `membros_guarda_dev` reescrito, o gatilho simétrico e o CHECK vão na **contração** (`0230`). Se fossem na expansão, o rollback
  teria de devolver as memberships dev ANTES de desfazer as guardas, o que inverte a ordem da regra 10.

**6. A observabilidade sem a legada.** Cada função:
- `dev_checagens_integridade()` e `ultima_migracao_aplicada()`: `if not public.e_plataforma() then raise 42501`, com a frase de hoje;
- `checagens_integridade_resumo()` e `ledger_de_migracoes()`: `if not (public.e_plataforma() or exists (select 1 from
  public.empresas_do_membro())) then raise 42501`, com a frase de hoje. A conta do smoke (consulta ativa da WAP) passa (F55). O
  `e_plataforma()` explícito tira a dependência de ordem em relação à `0225`;
- `checagens_integridade_nucleo()`: a peça 7 sem a legada.

*O que fica para a F73:* com duas empresas, o resumo é do sistema inteiro e mostraria a um membro de A os totais de B (só contagem, sem
amostra). Hoje, com uma empresa, é o mesmo número. Fica registrado na nota da F73 ("o resumo por empresa").

*A lista permanente, numa fonte só:* `src/lib/auth/legada-permanente.ts` exporta `CHAMAM_A_LEGADA = []` e
`CARREGAM_O_LITERAL = ['empresa_legada', 'empresas_com_modelo_de_termo']`. A trava de mesa a lê. O roteiro SQL a espelha num array, e
um teste de mesa compara o texto do array com a constante (o molde de `EMPRESA_LEGADA_ID` × `0152`).

**7. A ordem expandir/contrair, e a janela.** A ordem:
1. a expansão inteira (`0224`–`0229`), com as memberships dev no lugar. As leituras saem iguais. **Três** comportamentos mudam,
   todos provados no CI e declarados (revisão, R10):
   - (a) a trava conta só `admin`;
   - (b) pedir o cargo dev é recusado;
   - (c) a conta de plataforma como ALVO de qualquer RPC de gestão (`exigir_gestao_de` e `vincular_conta`) é recusada, com a
     frase nova, inclusive para a própria plataforma: o I13b inverte;
2. o merge e o deploy do app novo;
3. a janela;
4. a simulação;
5. a contração (`0230`).

*A medição que decide a janela:* o app de HOJE depende da membership da plataforma (`getOperador`, fato 12). Uma instância velha servida
pela Skew Protection depois da contração expulsaria o Johnny para "acesso desativado". Por isso **a janela é de 12 h depois do deploy
pronto** (o molde da F67C e da F69). Os outros usuários não dependem disso: são membros.

*O app novo funciona nos dois estados:* o `getOperador` lê o cargo por `papel_na_empresa`. O roteiro de mesa (`acesso-cargo.test.ts`)
ganha os casos "plataforma com membership" e "plataforma sem membership", os dois com cargo `dev`.

**8. A visão conta a conta.** O instrumento é o bloco (7) de [`f69b-evidencias/instrumentos.sql`](f69b-evidencias/instrumentos.sql),
validado nos dois bancos nesta run. Ele roda para cada conta viva (`auth.users` com perfil não arquivado, as 2 da plataforma inclusive),
como `authenticated`, com as claims dela, numa transação `read only` que termina em `raise exception`, e monta o vetor:
- `papel_atual`, `e_plataforma`, `papel_na_empresa(WAP)`, `e_admin`, `pode_escrever`;
- a contagem dos 4 conjuntos e de `perfis_de_colegas`;
- a CLASSE do que a conta enxerga (`v`/`T`/`0`/número) em cada uma das 23 tabelas com policy de SELECT e nos 2 buckets;
- `ileg`, os autores ilegíveis para quem lê a linha.

*Saída:* o md5 da lista posicional, os md5 curtos por posição e o histograma; nenhum id. Na execução, o bloco migra para
`scripts/perf/conta-a-conta.mjs` como fase `f69b`, com o validador de comando fechado do instrumento.

*Quando roda:* no "antes" (refeito), depois da expansão, na simulação e depois da contração. Tem de dar **divergência 0** em todos, em
produção, para as 14 contas.

*A classe PARCIAL, escrita ANTES do "antes" refeito (revisão, R08):* uma classe que não é `v`/`T`/`0` sai no vetor como `P`. Hoje
só `storage.termos` é parcial: 344 legíveis por TODA conta, por causa do arquivo sem linha. O md5 posicional compara `P` com `P`. O
número de cada `P` vai num mapa à parte (`parciais`), e a regra para ele é:
- **o mesmo número para todas as contas que o veem, no mesmo bloco** (aí a divergência é real);
- **o mesmo número do "antes"**, só se o total do dono não andou.

Entre o "antes" e o fim da contração passam mais de 12 h, e um termo gerado nesse intervalo muda o 344 sem relação nenhuma com a
fase. Além disso, o bloco relê o total de cada tabela como o dono, no fim: tabela cujo total mudou no meio é corrida, contada à
parte, e o bloco roda de novo. Não é divergência (o molde do `conta-a-conta.mjs`).

*O ensaio não tem plataforma* (fato 4). Lá a prova da plataforma é a fixture da decisão 9 da ordem: conta, perfil e
`plataforma_admins`, sem membership, criados e desfeitos dentro da transação.

**9. A simulação e a contração.** A `0230_contracao_plataforma_fora_de_membros.sql` é da classe `DESTRUTIVA`. *(Reescrita depois
da revisão adversarial do plano — achados R5, R7, R9, R11 e R12 em [`revisao/plano.md`](f69b-evidencias/revisao/plano.md).)*

**A parte destrutiva vai num ÚNICO bloco `do`.** O CI aplica cada arquivo com `psql -f` SEM `-1`, em autocommit (medido em
`.github/workflows/ci.yml:275/288`). Uma janela num comando de topo separado não chegaria ao DELETE. E um apply em autocommit
sobre um banco com dados apagaria os vínculos e pararia na membership, a pior metade. Dentro do `do`, nesta ordem:
1. `lock table public.membros, public.operador_filiais in share row exclusive mode`. Bloqueia ESCRITA concorrente (nenhum
   vínculo nasce entre os dois CTEs) e não bloqueia leitura;
2. `perform set_config('estoque.gestao_usuarios', 'on', true)`: a janela oficial. Sem ela, o `membros_guarda_dev` de hoje
   recusa apagar membership dev (42501). É o molde da `0153`;
3. **o backup e o apagar dos vínculos, num CTE de um comando só**: `with alvo as (select vf.* from operador_filiais vf where
   vf.membro_id in (select m.id from membros m where m.profile_id in (select pa.profile_id from plataforma_admins pa))), copia
   as (insert into backups_migration (migration, tabela, coluna, chave, valor_anterior) select '0230_…sql',
   'public.operador_filiais', c.key, <empresa_id:membro_id:filial_id>, c.value from alvo a, jsonb_each(to_jsonb(a)) c
   returning 1) delete from operador_filiais vf where (empresa_id, membro_id, filial_id) in (select … from alvo)`.
   Depois, `get diagnostics` da contagem;
4. **pós-condição 1:** se sobrou algum vínculo de membership da plataforma, `raise` ("nada foi apagado"). Assim a FK
   `operador_filiais_membro_fk … on delete cascade` nunca apaga vínculo sem par;
5. **o backup e o apagar das memberships**, o mesmo CTE com `W` = `m.profile_id in (select pa.profile_id from
   plataforma_admins pa)`, a chave = `m.id`;
6. fecha a janela;
7. **pós-condição 2:** os pares gravados sob esta migration = linhas de vínculo × colunas de `operador_filiais` + linhas de
   membership × colunas de `membros`. As colunas vêm de `pg_attribute`, nunca de número escrito. Se não bater, `raise`.

Fora do `do`, no topo:
- `set lock_timeout = '2s'`;
- o `membros_guarda_dev` reescrito;
- a função nova e o gatilho simétrico;
- `add constraint membros_sem_cargo_dev check (papel <> 'dev')`;
- `reset lock_timeout`;
- o rodapé ROLLBACK, que cita `backups_migration where migration = '0230_…sql'`.

**O formato do backup:** um **par por coluna** (o contrato da F63, `coluna` + `valor_anterior`, nunca a linha inteira numa coluna
só), com `jsonb_each(to_jsonb(linha))`. A `chave` é o `id` da membership e, nos vínculos, `empresa_id:membro_id:filial_id`, a PK
composta. Use a forma EXATA medida: o alias `c` sem lista de colunas e o `copia` sem lista de colunas. As variantes
`jsonb_each(…) c(coluna, valor)` e `, copia(x) as (` o classificador lê como chamada de função e marca ILEGÍVEL (R13).

*Por que não o bloco canônico da F63.* O `classificar-migration.mjs` exige o bloco canônico ANTES de UPDATE/upsert/merge e
**reprova** o bloco antes de um DELETE ("bloco de backup sem o comando que ele protege logo depois"). Isso foi medido nesta run,
com o classificador real. Afrouxar o classificador é proibido; o CTE dentro do `do` passa.

**Medido nesta run:** o `classificar()` e o `conferirMigration()` REAIS, sobre um rascunho de mesa da forma adotada (o `do` com a
trava, a janela, os dois CTEs e as pós-condições, mais o CHECK e o rodapé), dão `DESTRUTIVA` e **0 problemas** (0 ilegível,
0 válvula). A primeira forma (os CTEs no topo) também dava 0, mas falhava no autocommit (R12). Ver
[`censo/classificador-0230-rascunho.txt`](f69b-evidencias/censo/classificador-0230-rascunho.txt).

*A ressalva medida:* o classificador só reconhece par de backup em comando que COMEÇA por `insert into public.backups_migration`.
Por isso não cobra do CTE o rodapé de restauração. O teste de mesa da forma da `0230` cobra: o rodapé; o mesmo `W` nos dois CTEs; o
`lock table`; as duas pós-condições. Fica registrado como o molde do DELETE com backup no Anexo F69B do RUNBOOK.

**Os números.** `backups_migration` está vazia nos dois bancos: a F69B é a **primeira** a gravar pares reais. Medido no catálogo
de produção: `membros` tem 6 colunas (`id, empresa_id, profile_id, papel, ativo, created_at`) e `operador_filiais` tem 5
(`usuario_id, filial_id, created_at, empresa_id, membro_id`).
- São **42 pares** (2 × 6 + 6 × 5) para as **8 linhas** apagadas. A ordem diz "as 8 linhas em `backups_migration`". A prova
  conta as duas coisas: 8 chaves distintas (2 em `public.membros`, 6 em `public.operador_filiais`) e 42 pares, cada chave
  com todas as colunas da sua tabela (R6).
- A contagem esperada: `backups_migration` 0 → 42; `membros` 17 → 15; `operador_filiais` 25 → 19.
- Vale a retenção mínima de 90 dias (o comentário da `0159`).

**A SIMULAÇÃO em produção, antes do apply.** É a **única escrita autorizada em produção fora dos applies**. Ela é **um único bloco
`do`**, gerado por um script de mesa (`scripts/f69b/simulacao.mjs`) a partir do arquivo da `0230`, e não colado à mão. O `do`:
1. executa os comandos da `0230` na ordem: o `do` destrutivo como bloco aninhado; a guarda; a função e o gatilho novos;
2. no lugar do `add constraint`, confere o MESMO predicado (`not exists (select 1 from membros where papel = 'dev')`) e
   `raise` se falhar;
3. roda a visão conta a conta (o bloco (7)) **e as 13 checagens**, e devolve as duas no payload do `raise exception` final (R9:
   um select depois do `raise` nunca roda, e um antes se perde);
4. termina SEMPRE em `raise exception`.

Um teste de mesa confere que o texto gerado contém, byte a byte, cada comando da `0230`, salvo as duas trocas declaradas: o topo
`select` → `perform`, e o CHECK → o predicado.

*Por que sem `add constraint`:* ele pega ACCESS EXCLUSIVE em `membros`, e a trava ficaria presa até o fim do bloco, durante a
visão inteira (14 contas × 23 tabelas + as FKs de autor). Nesse intervalo, TODA leitura com RLS (o piso lê `membros`) e o
`getOperador` esperariam em produção (R5). O CHECK não muda leitura nenhuma: conferir o seu predicado prova o mesmo. A `lock table
… share row exclusive` do `do` bloqueia só escrita em `membros`/`operador_filiais` durante os segundos da simulação.

*Por que um `do` só, sem `begin;`/`rollback;`:* com `begin;` explícito pelo `execute_sql`, o erro do `raise` aborta a transação
(os dados voltam), mas o `rollback;` seguinte é pulado. A sessão ficaria em "transação abortada" até a conexão fechar, e uma
conexão de pool devolvida nesse estado contamina o próximo uso (R11). Um único statement é atômico e não deixa estado.

*Dentro dela*, no payload, sai também o invariante: 0 linha em `membros ⋈ plataforma_admins`, 0 linha com `papel = 'dev'` e
`dev_fora_da_plataforma` = 0 (revisão, F4/F14).

*O único resíduo declarado* (revisão, F15): o `insert` em `backups_migration` avança a sequência identity
(`backups_migration_id_seq`), e o avanço não volta no rollback. Os ids dos pares da contração real não começam em 1. Não muda dado.

*Depois dela confere-se, fora da transação:*
- `membros` 17, `operador_filiais` 25 e `backups_migration` 0, inalterados;
- o md5 do TSV de funções igual ao de antes;
- nenhum CHECK novo;
- o gatilho novo ausente.

Divergiu: a contração **não entra**, e é bloqueio.

*No ensaio* a contração apaga 0 linhas: não há dev nem plataforma. A prova é a contagem antes e depois, e `backups_migration` com
0 pares desta migration.

**10. As personas e o seed.** A `seed.dev` do `scripts/seed.ts` nasce plataforma: conta + `plataforma_admins`, sem membership e sem
vínculo. Sai a promoção manual. `scripts/smoke/persona.ts` não muda (cria o admin do smoke). O ensaio continua sem plataforma real: não
se cria uma.

*O conferidor no ensaio* roda como a persona consulta, como na F69, porque a `seed.admin` está desativada lá. As leituras de admin e de
dev ficam para o conferidor de produção, com a conta do smoke, e para o CI.

**11. A lista de usuários e a régua.** As 2 contas somem da lista da WAP sozinhas: `contas_da_empresa` e `listarUsuarios` só listam
membros. A régua tem duas medidas.

*O `k4` estável* (`id|cargo|situação|banido`, por id, sem último acesso e sem e-mail, que mudam com login):
- no "antes" calculam-se o `k4` dos 14 e o `k4` dos 14 **menos** as 2 da plataforma (o SQL (4t) da F69 com `and p.id not in (select
  profile_id from plataforma_admins)`);
- depois da contração, o `k4` da página nova (`scripts/f69/regua-pagina-usuarios.mts`, a conta do smoke) tem de ser **igual ao "antes
  menos 2"**, com n 12.

*A tupla completa:* `(4t)` sem a plataforma × a página, **no mesmo minuto**, depois da contração, como a F69 fez.

Nenhuma tela nova para listar a plataforma (F70).

**12. Os cargos na tela.**
- `CARGOS_CONCEDIVEIS = ['admin', 'operador', 'consulta'] as const` (`papeis.ts`), com um teste de mesa = `PAPEIS` sem `'dev'`. Usada
  pelo `CargoEFiliais`, pelo `papelSchema` do convite e da edição e pelo `decidirConvite`;
- `PAPEIS` continua o cargo de navegação. O rótulo "Desenvolvedor" continua no cabeçalho, na barra, na paleta e em `/dev`;
- as fotos fictícias saem da prévia estática (`previa-f69b.tsx`, molde da `previa-f61`/`previa-f69`), 3 larguras × 2 temas: antes, o
  seletor com 4 cargos; depois, com 3.

**13. Os catálogos.** A §5 tem cada um. Em resumo:
- `catalogo_secdef`: 81 → 82 nomes, com a função nova. As 17 recriadas mantêm o nome; a ACL de `existe_outro_admin_ativo`
  é refeita depois do DROP;
- `catalogo_policies`: não muda;
- `integridade_tenant` L4: +7 nomes de exclusão, 45 → 38 funções, constante re-medida no CI;
- `kit_motivo_da_empresa` C8a: o md5 novo da peça 7;
- `seguranca_catalogo`: o gatilho novo com EXECUTE revogado;
- `integridade_alarme` e `ledger_de_migracoes`: + a plataforma sem membership.

*O universo de `definer_sem_tenant`:* não ganha função com parâmetro de cliente (a nova é de gatilho). O número é medido no
CI e escrito na ata.

*Os advisors esperados, declarados ANTES:*
- segurança: INFO `rls_enabled_no_policy` 8 → 8, WARN `authenticated_…` 49 → **49** (a função nova não é executável), WARN `anon_…`
  2 → 2, WARN leaked 1 → 1, ERROR 0;
- desempenho: o mesmo de antes, salvo "unused_index", que anda sozinho.

**14. A prova de duas empresas no CI.** O roteiro `supabase/tests/plataforma_sem_membership.sql`, com as empresas fictícias A e B e uma
conta em `plataforma_admins` SEM membership.

*A plataforma:*
- lê e escreve nas duas, uma tabela por família da §3;
- é `dev` nas duas (`papel_na_empresa`, `e_dev_na`, `pode_escrever_unidade`) e lê todos os perfis.

*Um membro de A* lê o nome da plataforma e não lê perfil de B.

*A sessão de quem é só de A, contra CADA função mudada ou cuja resposta muda* (revisão, R11; cada linha é uma célula do roteiro):

| Função | Chamada pela sessão só de A | Recebe | Por quê |
|---|---|---|---|
| `e_plataforma()` | — | `false` | nunca NULL |
| `papel_atual()` | — | o cargo dela em A | o piso é da conta; o ramo da plataforma não a pega |
| `empresas_do_membro()`, `empresas_de_escrita()`, `empresas_de_admin()`, `unidades_de_escrita()` | — (sem parâmetro) | só A / as filiais dela em A | conjunto da sessão: **vazio de B**, não erro |
| `perfis_de_colegas()` | — | os colegas de A ∪ os perfis da plataforma | o ramo 3; **nenhum** perfil só de B |
| `papel_na_empresa(B)`, `e_dev_na(B)`, `e_admin_na(B)`, `pode_escrever_na(B)` | B | `NULL` / `false` | leitura de cargo: responder é inofensivo, e a forma das funções `*_na` é devolver, não recusar |
| `pode_escrever_unidade(B, f)` | B | `false` | idem |
| `existe_outro_admin_ativo(x, B)` | B | **42501 por privilégio** | não é executável por `authenticated` (o `revoke all` dos 4 papéis); só roda por dentro das RPCs |
| `exigir_gestao_de(B, …)` | B | **42501 por privilégio** | idem: é a guarda interna |
| `vincular_conta(B, …)` | B | **42501 pela guarda** (`e_admin_na(B)` falso) | escrita de identidade: recusa, nunca vazio |
| `definir_papel_usuario`/`definir_status_usuario`/`apagar_usuario`(B, …) | B | **42501** (a guarda comum: "Este usuário não pertence a esta empresa." ou "restrita a administradores") | idem |
| `dev_checagens_integridade()`, `ultima_migracao_aplicada()` | — | **42501** | não é plataforma |
| `checagens_integridade_resumo()`, `ledger_de_migracoes()` | — | os números | membro ativo de alguma empresa (F55). O resumo é do sistema: a nota da F73 |

*A trava:* a empresa com 1 admin + a plataforma recusa rebaixar o admin; com 2, passa.

*E as recusas:* pedir dev é recusado; criar membership para a plataforma é recusado, com e sem a janela; o escopo NULL dá false e as RPCs
recusam.

**15. O injetor.** Uma mutação por classe de trava desta fase que nenhum teste de mesa derruba:
- (m1) o ramo da plataforma tirado de `empresas_do_membro`;
- (m2) o ramo tirado do piso `papel_atual`;
- (m3) `perfis_de_colegas` sem o ramo 3;
- (m4) `perfis_de_colegas` com todos os perfis para o membro comum;
- (m5) `existe_outro_admin_ativo` contando a plataforma (`or exists plataforma_admins`). Com o CHECK no lugar, `'dev'` não existe mais
  em `membros` e a mutação "conta dev" seria equivalente, então não entra;
- (m6) o `membros_guarda_dev` aceitando a plataforma;
- (m7) `empresa_legada()` de volta numa guarda de observabilidade.

*O que as recriações quebram no catálogo do injetor, que resolve o `corpoVigente` no IMPORT:*
- 3 mutações perdem o trecho literal e derrubam o import inteiro: `f52-admin-ativo-volta-a-igualdade-crua` (`:1370`),
  `f67-outro-admin-conta-todas-as-empresas` (`:3670`) e `reaud-ae-ledger-sem-guarda-de-papel` (`:2281`);
- 8 usam `mutarFuncaoSemReplace` e quebram com `create or replace`: `:2544`, `:2559`, `:2574`, `:2589`, `:2604`, `:2714`,
  `:4430`, `:4528`;
- 2 ancoram no `papel_atual` (`:2619`, `:2634`);
- as que trocam `in ('dev','admin',…)` mudam com a saída do `'dev'`.

- **recontado pela revisão (R04): são 27 mutações sobre funções recriadas, 15 com `mutarFuncaoSemReplace`** (+ as 3 de
  `exigir_gestao_de` e as 4 de `vincular_conta`, que quebram o import com a `0228`). Também quebra a
  `f62-guarda-de-profiles-esquece-a-membership`, que perde o trecho com a `0228`;
- **a `0227`** escreve `drop function …(uuid, uuid);` e depois `create or replace function …`, e não `create function`. Assim as
  `mutarFuncao` de `existe_outro_admin_ativo` geram um texto aplicável por cima.

Tudo é reescrito no MESMO commit da migration que muda o corpo, medido na mesa.

*O teto (revisão, R13):* **N = 217 + 7 (m1–m7) − as que ficam sem objeto**. São candidatas a sair, com o porquê escrito por
item: a `f52-admin-ativo-volta-a-igualdade-crua` e a `f67-outro-admin-conta-todas-as-empresas`, que mutam o `coalesce(p_escopo,
empresa_legada())` que deixa de existir, e as que mutam o `'dev'` numa lista de membership que deixa de ter `'dev'`. O número EXATO
sai do inventário item a item do 1º commit de migration, contra o código daquele dia, e é escrito na ata antes do push. Esta run
não o fixa porque o inventário depende do texto exato das migrations, que não existem. A quarentena fica abaixo de ⅓.

**16. O rollback e o encadeamento.** *(Reescrita depois da revisão adversarial: achados R1 (crítico), R2, R3, R4, R8 e R14.)*

**Dois arquivos, não um.** O rollback se divide em dois, no molde da F62 (`F62-1-…`/`F62-2-…`); juntos, eles são o "F69B-desfaz" da
ordem, a divergência declarada.
- `supabase/rollback/F69B-1-desfaz-contracao.sql`;
- `supabase/rollback/F69B-2-desfaz-expansao.sql`.

*Por que dois:*
- entre as duas partes entra o **deploy do app velho**, por causa do R1, abaixo;
- os roteiros do CI precisam rodar **só** a parte 1, para provar o estado de expansão (R8). Um `\ir` de um arquivo só roda tudo.

**A parte 1 desfaz a `0230`.** *A chave de idempotência* (revisão, F3): a parte 1 age se houver par da `0230` cuja linha NÃO esteja
em `membros`/`operador_filiais`, ou se o CHECK ou o gatilho novo existirem. Senão é no-op. Assim uma execução parcial (o CHECK já
derrubado, o insert falhou) é retomada pela reexecução, e não vira no-op. Tudo num único `do` (o molde F62-1): a janela não chega ao
INSERT num comando solto em autocommit.
1. o `membros_guarda_dev` volta ao corpo da `0153`, com o `proconfig` e o `comment` de antes;
2. `drop trigger` e `drop function` do gatilho simétrico;
3. `drop constraint membros_sem_cargo_dev`;
4. num `do`: a trava das duas tabelas; a janela; `insert into membros … select … from backups_migration where migration =
   '0230_…sql'`, a linha reconstruída por chave com `jsonb_populate_record(null::public.membros, jsonb_object_agg(coluna,
   valor_anterior))`, **o mesmo `id`** (a FK composta dos vínculos o exige), e depois os vínculos. **Sempre de
   `backups_migration`, nunca de literal** (a sabotagem I). Tudo com `on conflict do nothing`;
5. a pós-condição: cada chave dos pares tem a sua linha de volta. Se faltar, `raise`, e nada fica;
6. **consome os pares** (R2): `delete from backups_migration where migration = '0230_…sql'`, depois da pós-condição, na mesma
   transação.

*Por que consumir os pares:*
- reaplicar a `0230` depois de desfeita gravaria a MESMA chave `(migration, tabela, coluna, chave)` e daria 23505;
- o `F63-desfaz` recusa apagar a tabela enquanto houver par (55000).

Com as linhas de volta nas tabelas, o par é redundante. A trilha fica na ata e no relatório.

**A parte 2 desfaz da `0229` até a `0224`, nesta ordem.**
- *Os corpos:* os anteriores de cada uma das 16 funções, copiados do corpo vigente de antes da `0224` e **conferidos no banco**
  antes de escrever (memória "corpo vivo diverge do arquivo"). Cada um com o seu `proconfig` e o seu `comment` de antes, porque a
  impressão dos roteiros de rollback compara `md5(prosrc)`, `search_path`, EXECUTE e comentário (R14).
- *`existe_outro_admin_ativo`* volta por DROP + CREATE **com** o default, e os grants são refeitos.
- *A guarda do topo (R3):* a parte 2 **recusa** (`raise`, nada muda) se alguma conta de `plataforma_admins` com perfil vivo não
  tiver membership ATIVA na empresa legada. Com isso, ela não devolve a `e_plataforma` da `0154`, que exige a membership, a um banco
  em que a plataforma ficou sem membership. A mensagem manda rodar a parte 1 antes, ou resolver os pares.

*Idempotente:* cada parte, nos dois estados (só a expansão; a expansão + a contração).

*O encadeamento:* a parte 1 e a parte 2 rodam **antes** do `F69-desfaz.sql`. Os três em sequência voltam à impressão do catálogo de
antes da `0218`. Isso é provado em `supabase/tests/f69b_rollback.sql` + `rollback-f69b.test.ts` (o molde da F69), com DADO plantado:
2 plataformas, as 2 memberships dev e os vínculos. O ciclo é aplicar → desfazer → reaplicar → desfazer, e a reaplicação passa porque
a parte 1 consumiu os pares.

*Os 12 roteiros `f6*_rollback.sql` (R4)* medem o "antes" sobre a cadeia INTEIRA e reaplicam até a última migration da fase deles.
Com a `0224`–`0230` na cadeia, cada um precisa de duas coisas:
- (a) o `\ir` das DUAS partes antes de cada `\ir F69-desfaz.sql` (18 pontos);
- (b) a reaplicação estendida até a `0230`, senão o "antes" (que já tem os objetos da F69B) nunca volta.

Os testes de mesa que contam as ocorrências (`rollback-f67b/f68/f68b/f69.test.ts`) mudam no mesmo commit.

*A prova do estado de expansão no CI (R8):* dentro da transação do roteiro, roda-se `\ir` SÓ da parte 1 e se planta a membership dev
da plataforma com um helper EXPLÍCITO de `_asserts.sql`, `pg_temp.plantar_membership_dev_da_plataforma(pessoa)`. Ele abre a janela,
porque a guarda da `0153` volta com a parte 1 e recusa INSERT dev sem ela. O `plantar_cargo` deixa de plantar dev. A visão sai igual
com e sem a membership.

*Pelo SQL do painel*, sem depender do app: é o caminho se a plataforma ficar sem acesso (RUNBOOK, Anexo F69B).

**17. A trilha.** A contração não passa por RPC de gestão e **não grava** em `eventos_admin`: a trilha dela é `backups_migration` (8 chaves
em 42 pares, com a migration de origem, até a parte 1 do rollback consumi-los) e a ata. Uma linha de `eventos_admin` exigiria um autor, e a migration não tem sessão.

**18. As 13 checagens.** Medido na leitura do núcleo: nenhuma das 13 conta perfil sem membership, membership dev, vínculo de dev ou a
plataforma. As peças 4 e 5 comparam `profiles` × `auth.users`; a 7 filtra `papel = 'operador'`.

*O que se espera:* a contração muda **0** números, e a mudança da peça 7 muda 0 com uma empresa. A prova é medida: as 13 lidas como
o dono DENTRO do bloco da simulação, depois dos comandos da contração, e devolvidas no payload do `raise` (decisão 9); e de novo
depois da contração. Nada de forma nova, nada sobe.

**19. A ficha F69B reescrita.** Na Frente F da execução, no molde da F68/F69 (a ficha de origem preservada embaixo):
- o escopo real (§2–§4), as decisões 01/12-4/5/6, os números medidos (§1) e as divergências (§6);
- a linha da tabela de fases: `0224`–`0230`, expansão × contração;
- as notas:
  - **F70**: onde a plataforma se vê; a escolha de empresa pela plataforma; a lista das contas de plataforma; o Consolidado que mistura
    empresas; os leitores de filiais sem `empresa_id` (`queries/filiais.ts:35`, `fonte-operador.ts:86`, `recorte-filiais.ts:46`), que
    para a plataforma passam a ver toda empresa quando houver a segunda;
  - **F71**: as frases do `CLAUDE.md` da raiz que esta fase envelhece: a hierarquia "dev ⊃ admin ⊃ operador ⊃ consulta" como cargo por
    empresa; "Só o dev:"; `e_dev()` (que não existe desde a F67); "dev/admin escrevem em todas as filiais". Elas são **só listadas**;
  - **F72**: o piso ganhou o ramo da plataforma, e a revogação precisa preservá-lo no termo de empresa (o ramo dos conjuntos);
  - **F73**: a primeira empresa nova nasce com um admin próprio (01/12-5); o resumo de integridade por empresa (decisão 6).

**20. A versão e o texto do registry.** `1.79.0` (fase → MINOR), com estas mudanças em linguagem de operador:
- "As contas do suporte do sistema deixaram de aparecer em Administração › Usuários: elas não são usuários da empresa.";
- "O cargo Desenvolvedor deixou de ser oferecido ao convidar ou editar um usuário.";
- "O histórico continua mostrando quem fez cada registro, inclusive o suporte do sistema.";
- "A empresa precisa manter pelo menos um administrador próprio: o suporte do sistema não conta como administrador da empresa."

---

## 8. A ordem das migrations e a do rollback

| # | Arquivo | Classe (só existem ADITIVA, BACKFILL e DESTRUTIVA — revisão, R10/R06) | O que faz | Recria |
|---|---|---|---|---|
| **EXPANSÃO** — antes do deploy, com as memberships dev no lugar |
| 0224 | `0224_plataforma_sem_membership.sql` | ADITIVA | `e_plataforma()` sem `membros` e sem a legada | `e_plataforma` |
| 0225 | `0225_piso_e_conjuntos_da_plataforma.sql` | ADITIVA | o ramo da plataforma no piso e nos 4 conjuntos; `'dev'` fora das listas da membership | `papel_atual`, `empresas_do_membro`, `empresas_de_escrita`, `empresas_de_admin`, `unidades_de_escrita` |
| 0226 | `0226_perfis_da_plataforma_legiveis.sql` | ADITIVA | `perfis_de_colegas()` com os 3 ramos | `perfis_de_colegas` |
| 0227 | `0227_ultimo_admin_sem_a_plataforma.sql` | ADITIVA (o `drop function` sem cascade é ADITIVA no classificador; só `drop … cascade` é DESTRUTIVA) | a trava só com `'admin'`, sem default, NULL → false; `drop function …(uuid, uuid)` + `create or replace function …` (para as mutações aplicarem por cima, R04) | `existe_outro_admin_ativo` |
| 0228 | `0228_cargo_dev_da_plataforma.sql` | ADITIVA | as recusas de dev e de alvo plataforma; o `profiles_guarda_dev` por `plataforma_admins` | `exigir_gestao_de`, `vincular_conta`, `profiles_guarda_dev` |
| 0229 | `0229_observabilidade_sem_legada.sql` | ADITIVA | as 5 de observabilidade sem a legada | `dev_checagens_integridade`, `ultima_migracao_aplicada`, `checagens_integridade_resumo`, `ledger_de_migracoes`, `checagens_integridade_nucleo` |
| — | **o merge, o deploy, a janela de 12 h, a simulação** |
| **CONTRAÇÃO** — depois do deploy, da janela e da simulação limpa |
| 0230 | `0230_contracao_plataforma_fora_de_membros.sql` | **DESTRUTIVA** | o backup de 2 + 6 linhas; o delete com a janela; o `membros_guarda_dev` reescrito; o gatilho simétrico (função nova); o CHECK `membros_sem_cargo_dev` | `membros_guarda_dev` + 1 nova |

**Cada migration leva:**
- o cabeçalho de classe validado por `classificar-migration.mjs`;
- o rollback no rodapé;
- `db:lock` no mesmo commit;
- `set lock_timeout = '2s'`/`reset`, sem `begin`/`commit`;
- para cada definer: `search_path ''`, nomes qualificados, `revoke all … from public, anon, authenticated, service_role` e o grant
  exato;
- a entrada em `RECRIACOES_AUTORIZADAS` com o motivo.

**A ordem é de dependência:**
- a `0224` antes da `0225`: o ramo usa a `e_plataforma` nova, e assim nunca há um estado em que a plataforma dependa de membership e de
  ramo ao mesmo tempo;
- a `0229` usa `e_plataforma() or …`, sem depender da `0225`.

Cada estado intermediário é seguro: a membership ainda está lá.

**A ORDEM DO ROLLBACK (regra 10 — o inverso do apply), também no rodapé de cada migration.** *(Corrigida pela revisão adversarial,
achado R1, crítico: a regra genérica da ordem, "o revert do app primeiro", tranca a plataforma fora a partir do estado contraído.
O app velho lê a membership da conta logada (`getOperador`, fato 12) e expulsa quem não a tem. O inverso EXATO do apply
"expansão → deploy → contração" é "desfazer a contração → revert e deploy → desfazer a expansão".)*

**Com a contração aplicada** (o estado final da fase):
1. `F69B-1-desfaz-contracao.sql`, pelo SQL do painel. As memberships e os vínculos da plataforma voltam de `backups_migration`. O
   app NOVO funciona com e sem a membership, então este passo não quebra ninguém;
2. o revert do PR de código e o deploy. O app velho volta a encontrar a membership;
3. `F69B-2-desfaz-expansao.sql` (ele recusa se o passo 1 não tiver devolvido as memberships);
4. só então, se for o caso, o `F69-desfaz.sql`.

**Só com a expansão aplicada** (antes da contração):
1. o revert do PR de código e o deploy (se o app novo já estiver no ar);
2. `F69B-2-desfaz-expansao.sql`;
3. o `F69-desfaz.sql`, se for o caso.

**Se a plataforma perdeu o acesso**, em qualquer estado: o passo 1 da primeira lista, pelo painel, ANTES de qualquer diagnóstico.

---

## 9. O "antes" e as réguas

**Medido nesta run** (validação dos instrumentos e linha de comparação; [`censo/bancos-01-12.txt`](f69b-evidencias/censo/bancos-01-12.txt)):

| | produção | ensaio |
|---|---|---|
| funções · definer · `anon` | 133 · 81 · 2 | 133 · 81 · 2 |
| md5 do TSV de funções | `15aab129…` | `15aab129…` |
| policies · md5 | 62 · `4b479600…` | 62 · `4b479600…` |
| identidades | o fato 3 | o fato 4 |
| autoria da plataforma · ilegíveis pela regra nova | o fato 5 · 0 | — |
| as 13 checagens | 12 / 3 / 57 / 1 · nove 0 | `operador_sem_filial` 1 · doze 0 |
| visão conta a conta | 14 contas · `1952c7cd…` · `ileg` 0 em todas | 5 contas · `a12e3b48…` · `ileg` 0 |
| advisors de segurança | 8 INFO · 49 + 2 + 1 WARN · 0 ERROR | igual |

**Refeito na execução, logo antes do primeiro apply** (com a `0223` já aplicada):
- o bloco (1), com um `fn_md5_fora_da_fase`: o md5 do TSV SEM as 17 recriadas e sem a nova. É a prova "as funções fora da fase,
  byte a byte" depois de cada migration (revisão, R17). Junto vai **a lista por função** (assinatura + md5 do `prosrc` + ACL),
  salva no "antes";
- o md5 de `qual`/`with_check` de TODAS as policies;
- o md5 do `prosrc` de TODAS as funções, com assinatura;
- as identidades, a autoria, as 13 checagens e a visão conta a conta;
- a régua da lista: o `k4` dos 14, o `k4` dos 14 menos os 2, e o (4t) dos dois;
- os advisors de segurança e de desempenho;
- `medir-rls.mjs` (F0/F4) com um membro comum, para a régua da decisão 2.

---

## 10. Portões

0. **Antes de CADA apply** (expansão e contração, nos dois bancos): `dev_fora_da_plataforma` = 0, ou seja, nenhuma membership
   dev de conta fora de `plataforma_admins`. Com ele, a decisão 2 (o `'dev'` fora das listas dos conjuntos) e o `papel_atual`, que
   ainda honra uma membership dev pelo ramo da membership, são inertes. Se ele não valer, bloqueio (revisão, F14).
1. As travas vermelhas e o CI verde liberam o apply no ensaio.
2. O ensaio com a prova viva limpa (a fixture de plataforma desfeita; a visão igual; as 13 iguais; o conferidor com 0 recusadas) libera o
   apply de produção.
3. Produção com o catálogo, a visão conta a conta (divergência 0, as 14), o smoke e o conferidor limpos libera o merge.
4. O deploy, com `/api/saude` em `1.79.0`, mais **12 h** de janela e a simulação limpa liberam a contração.
5. A contração nos dois bancos, com a visão, o `k4` "menos 2", as 13 e o smoke, mais a Parte B limpa, liberam o fechamento.

---

## 11. Fora (não entra)

- **Das outras fases:** tudo o que é de outra fase (F70, F71, F72, F73), como já está nas fichas e na ordem.
- **Escritas que esta fase não faz:**
  - qualquer linha de `plataforma_admins`;
  - as 15 memberships de fora;
  - qualquer escrita de identidade em produção além da `0230` e da simulação desfeita.
- **O catálogo que não muda:**
  - o texto das 62 policies;
  - `profiles.papel`/`ativo`;
  - Storage, Realtime, a porta pública, os domínios e o convite (salvo o caso dev);
  - o enum `papel_usuario`.
- **O código morto do `'dev'`** em `apagar_usuario`, `definir_papel_usuario` e `definir_status_usuario`, e a frase "do sistema" da
  trava: ficam no backlog.

---

## 11b. As sabotagens A–J e o que detecta cada uma (critério 21)

*(Acrescentada pela revisão adversarial, R12: cada sabotagem com o detector, o cenário rotulado e o arquivo de evidência. Os rótulos
de cenário são literais, `✗ <rótulo>` ou `assert_zero_de('<rótulo>'`, porque o injetor só reconhece a forma literal; memória
"roteiro novo: rótulo literal".)*

| | A sabotagem | Quem acusa | A evidência |
|---|---|---|---|
| **A** | `e_plataforma()` de volta ao corpo da `0154` | `plataforma_sem_membership.sql`, o cenário "a plataforma SEM membership é plataforma"; também acusam todas as células da plataforma (ela perde tudo) | [`sabotagens/A.txt`](f69b-evidencias/sabotagens/A.txt) |
| **B** | um dos 4 conjuntos ou o piso sem o ramo | `plataforma_sem_membership.sql`, a família da §3 daquela função (ex.: sem o ramo em `empresas_de_escrita`, o INSERT de `itens` em B pela plataforma reprova); as mutações m1/m2 | [`sabotagens/B.txt`](f69b-evidencias/sabotagens/B.txt) |
| **C** | `perfis_de_colegas()` sem os perfis da plataforma | o roteiro: "o membro de A lê o nome da plataforma". O instrumento de autores, na sua versão de CI: uma movimentação de A criada pela plataforma; o membro de A lê o autor; `ileg` = 0 | [`sabotagens/C.txt`](f69b-evidencias/sabotagens/C.txt) |
| **D** | `perfis_de_colegas()` com todos os perfis para o membro comum | o roteiro: "o membro de A não lê perfil só de B"; a mutação m4 | [`sabotagens/D.txt`](f69b-evidencias/sabotagens/D.txt) |
| **E** | `existe_outro_admin_ativo` contando a plataforma | o roteiro: "a empresa com 1 admin + a plataforma recusa rebaixar o admin" (a variante "conta a plataforma" é a que o CI vê); a mutação m5. A variante "conta `'dev'`" é **equivalente depois da `0230`** (com o CHECK no lugar nenhuma linha dev pode existir); no estado de expansão ela NÃO é: a **P11d** (a membership dev da plataforma plantada em A) a mata — a mutação `f69b-ultimo-admin-conta-o-dev` (revisão adversarial provas-5). A **trava das três camadas na mesa** acusa as duas pelo texto (a função vigente não pode citar `'dev'`). A ordem pede "o roteiro e a trava das três camadas": cada um acusa a sua variante, e o relatório diz qual | [`sabotagens/E.txt`](f69b-evidencias/sabotagens/E.txt) |
| **F** | uma RPC de conta aceitando o cargo dev, ou `CARGOS_CONCEDIVEIS` com `'dev'` | o roteiro: "`vincular_conta`/`definir_papel_usuario` com `'dev'` → 42501"; a mesa dos cargos concedíveis | [`sabotagens/F.txt`](f69b-evidencias/sabotagens/F.txt) |
| **G** | o banco aceitando membership para conta de plataforma | o roteiro: "INSERT em `membros` com o perfil da plataforma → 42501, com e sem a janela"; a mutação m6 | [`sabotagens/G.txt`](f69b-evidencias/sabotagens/G.txt) |
| **H** | `empresa_legada()` reinserida numa das sete funções | a catraca de mesa (o conjunto deixa de ser vazio) e a asserção de catálogo no CI (com a sabotagem sintética dela, uma função fictícia que cita a legada) | [`sabotagens/H.txt`](f69b-evidencias/sabotagens/H.txt) |
| **I** | o `F69B-1-desfaz-contracao.sql` recriando as memberships de um LITERAL, e não de `backups_migration` | `f69b_rollback.sql`: antes da parte 1, o roteiro ALTERA um `valor_anterior` em `backups_migration` (o `created_at` de uma membership, por exemplo). A linha restaurada tem de ter o valor DO BACKUP. Um desfaz por literal, com os ids constantes da fixture, passaria sem isto. Mais uma mesa: o INSERT da parte 1 lê de `backups_migration` e não contém uuid literal | [`sabotagens/I.txt`](f69b-evidencias/sabotagens/I.txt) |
| **J** | o rollback inteiro | `f69b_rollback.sql`: a parte 1 + a parte 2 devolvem o catálogo à impressão de antes da `0224` e as 8 linhas, e consomem os pares; o encadeamento com o `F69-desfaz.sql` volta à impressão de antes da `0218`; os 12 roteiros `f62`–`f69` verdes com a F69B no lugar (a reaplicação estendida até a `0230`) | [`sabotagens/J.txt`](f69b-evidencias/sabotagens/J.txt) |

---

## 12. A revisão adversarial DESTE PLANO (01/12/2026, 14:10–14:39)

**Como foi.** Quatro lentes em contexto limpo (opus): o banco e a segurança; a ordem, a contração e o rollback; o app; a completude
contra a ordem. Todas leram o plano e o código **pelo SHA `c017494a`**, nunca pela árvore. Depois, um cético (opus) tentou refutar
cada achado crítico ou alto. O arquivo completo, com a evidência, o voto e a disposição de cada achado, é
[`f69b-evidencias/revisao/plano.md`](f69b-evidencias/revisao/plano.md).

**Os números.** 55 achados, com sobreposição entre lentes: crítica 2, alta 6, média 24, baixa 23. O cético **manteve os 8** críticos e
altos. Ele rebaixou o R1/F1 a alta (é o mesmo achado nas duas lentes) e o R3 a média.

**O que mudou no plano por causa dela:**
- **(R1/F1, o mais grave)** a ordem de rollback "o app primeiro" trancaria a plataforma fora a partir do estado contraído. A ordem
  agora depende do estado (§8); o rollback virou dois arquivos (decisão 16);
- **(R2/F2)** a parte 1 do rollback agora **consome** os pares, porque reaplicar a `0230` dava 23505 e o `F63-desfaz` ficava preso;
  **(R3)** a parte 2 recusa se a plataforma estiver sem membership; **(R4)** os 12 roteiros de rollback reaplicam até a `0230`;
- **(R5/R7/R9/R11/R12/F3/F4)** a contração ficou:
  - a parte destrutiva num único `do`, com a `lock table`, o `W` escrito e duas pós-condições, porque o CI aplica em autocommit;
  - a simulação num único `do` gerado do arquivo, sem o `add constraint` (que seguraria ACCESS EXCLUSIVE em `membros` durante a
    visão) e com as 13 checagens no payload. Medido de novo no classificador real: 0 problemas;
- **(R6/F15)** 8 linhas = 8 chaves em 42 pares; a sequência que a simulação avança é declarada;
- **(R10/F8)** as classes viraram ADITIVA/DESTRUTIVA; **(R04)** o injetor foi recontado (27 e 15); **(R05/F11)** a L4 tem +8;
  **(R08)** a classe parcial `P`; **(R11)** a tabela função a função da decisão 14; **(R12)** o mapa das sabotagens (§11b);
  **(R17)** o md5 "fora da fase";
- **(F7)** as 4 frases literais; **(F10)** as 7 policies por linha; **(F12)** a trava advisory nos dois gatilhos; **(F14)** o portão
  `dev_fora_da_plataforma` = 0;
- **(A1–A7)** o app: o harness do `acesso-cargo`, a ajuda `:145`, a tabela na janela, o Zod em pt-BR, a frase da plataforma, os
  mapas de `rpc.ts`, o `conta-a-conta.mjs:354`.

**O que NÃO foi adotado, e por quê:**
- **(F13)** revogar o DML do service role em `plataforma_admins`. O seed local cria a persona de plataforma pelo client
  administrativo, e nenhum caminho de `src/` toca a tabela. Fica no backlog: revogar quando o seed escrever pela conexão SQL;
- **(R13, parcial)** o número EXATO do teto do injetor. A decisão 15 dá a fórmula; o número depende do texto das migrations, que
  esta run não escreve.

*Uma lição medida:* a ordem de serviço trazia "o revert do app primeiro" como regra genérica. A medição do `getOperador` (fato 12)
a contradisse, e foi a revisão que ligou as duas pontas.

---

## 13. O que a run de execução faz, e em que ordem

1. Confere o §0. Fechada a F69: rebaseia esta branch na `main`, remede o fato 1 e refaz o §9.
2. Confere este plano contra o código do dia. Tudo o que mudou entra no §1, como divergência.
3. Frentes B → G, como a ordem.

---

## 14. A execução (04/12/2026) — o fato 1 e as mudanças de desenho

**O fato 1, remedido às 10:25.** A F69 fechou:
- a `0223` está nos dois bancos (ledger 207 em produção e 220 no ensaio; `handle_new_user` `7ce5dfe9…`);
- o PR #109 foi mergeado (`04f6cd8d`), com a tag `v1.78.0` publicada nesse commit;
- o checkout principal voltou à `main`.

Esta branch foi rebaseada em `04f6cd8d`. O único conflito foi o fim do `DECISOES.md`, e as duas atas ficaram. O "antes" de
verdade é [`f69b-evidencias/antes/antes-04-12.txt`](f69b-evidencias/antes/antes-04-12.txt). Os corpos vivos das 17 funções
batem com o disco, byte a byte ([`antes/corpos-vivos.txt`](f69b-evidencias/antes/corpos-vivos.txt)).

**As mudanças de desenho da execução** (a ata da F69B as registra):
- **(a) Os ramos de membership ficam BYTE A BYTE.** As funções só GANHAM o ramo da plataforma (`union … where
  public.e_plataforma()`; o `papel_atual` por `coalesce`). O `'dev'` continua nas listas da membership, como código morto
  depois do CHECK. *Motivo:* com isso, as âncoras exatas das mutações seguem únicas e o rollback é trivial. O ramo da
  plataforma continua carregando o peso onde a prova acontece: no CI, depois da `0230`, nenhuma membership dev pode existir.
  A decisão 2 dizia "o `'dev'` sai das listas", e isto a substitui.
- **(b) `plantar_cargo` não muda.** Depois da `0230`, `plantar_cargo(x,'dev')` falha pelo CHECK, e o helper novo é
  `pg_temp.plantar_plataforma(pessoa)`. Dentro de um roteiro que rodou o `F69B-1`, o próprio `plantar_cargo(x,'dev')` planta a
  membership dev da plataforma (é o helper que o R8 pedia). Ele dispensa o `plantar_membership_dev_da_plataforma` da decisão 16.
- **(c) A ACL das recriadas.** O `revoke`/`grant` de cada função recriada por `create or replace` repete EXATAMENTE o da
  migration de origem, o que é no-op nos três bancos: o `service_role` que os bancos vivos herdaram pelo default ACL em 6 delas
  fica como está, e a impressão dos rollbacks não muda. O revoke dos quatro papéis vai onde há DROP (`existe_outro_admin_ativo`)
  e na função nova.
- **(d) O `search_path ''`** nas recriadas que tinham `public`: `papel_atual`, `existe_outro_admin_ativo`, `exigir_gestao_de`,
  `profiles_guarda_dev`, `dev_checagens_integridade`, `ultima_migracao_aplicada`, `checagens_integridade_resumo` e
  `checagens_integridade_nucleo`. Os corpos foram conferidos: só nomes qualificados e casts nativos.
- **(e) A classe parcial `P`** da visão conta a conta (R08) já está no instrumento (7). Medido: `storage.termos` andou de 344 para
  351 entre 01/12 e 04/12, e só a classe `P` não acusaria essa deriva como divergência.
- **(f) As 7 migrations no classificador real:** 6 ADITIVA e 1 DESTRUTIVA, 0 problemas cada. Na mesa PGlite, a cadeia inteira
  aplica (229 migrations).

**O que a revisão adversarial da execução mudou** (04/12; achado a achado na ata da F69B, em `DECISOES.md`):
- **(g) O seed não cria plataforma.** A persona `seed.dev` como plataforma contradizia a decisão 10 e o fato 4 (o ensaio fica sem
  plataforma; conceder é só por migration). Ela saiu de `scripts/seed.ts`.
- **(h) A ordem F69B-2 → F69-desfaz é executável.** O `F69B-2` recusa (`F69B_DESFAZ_2`) se o `F69-desfaz` já rodou. Os roteiros que
  repetiam as partes da F69B num banco já desfeito rodam só o `F69-desfaz`, e as travas TS reprovam a volta disso.
- **(i) As guardas puras do app são as da `0228`, para qualquer autor.** A conta do suporte como alvo e o pedido do cargo dev são
  recusados com as frases do banco, inclusive para a plataforma; a frase da F22 ("só um Desenvolvedor…") saiu.
- **(j) As provas que a revisão pediu.** A P3 ganhou P3k–P3q (as famílias positivas da plataforma que faltavam: UPDATE de
  `termos_gerados`, o Storage `termos` e `backups-import` em leitura e insert, reabrir `pendencias_item`, ler
  `_bkp_relatorios_gerados_f6a`); a P11d (estado de expansão) prova que o dev em `membros` não conta na trava, e a mutação
  `f69b-ultimo-admin-conta-o-dev`, que só ela mata, leva o teto a **225** (217 − 4 + 12; quarentena 2 de 227); P6c/P9d/P10f
  recusam pela mensagem exata; 9a/9b/9d de `isolamento_tenant.sql` e 5d de `cargo_dev.sql` deixaram de supor um banco só com as
  empresas do roteiro. Na mesa: `plataforma_sem_membership` 74 asserções, `isolamento_tenant` 51, `cargo_dev` 75,
  `cargo_por_empresa` 15, `identidade_por_empresa` 36, todos verdes; o lote de 225 inteiro DETECTADO. As sabotagens A–J estão em
  [`f69b-evidencias/sabotagens/`](f69b-evidencias/sabotagens/README.md) — a I mais fraca que a da ordem (só o `created_at` vem
  do literal; o resto da linha ainda lê o backup), e o README diz isso.
