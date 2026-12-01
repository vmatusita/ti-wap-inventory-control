# PLAN-F69B — A plataforma fora de `membros`

*01/12/2026 · ordem: [`docs/prompts/F69B-plataforma-fora-de-membros-ultracode.md`](prompts/F69B-plataforma-fora-de-membros-ultracode.md) ·
branch `f69b-plataforma-fora-de-membros` · versão `1.79.0` · migrations `0224`–`0230`.*

Este é o gabarito da fase, escrito ANTES do primeiro commit que toca `supabase/`, `src/` ou `scripts/`. É contra ele que a
revisão adversarial vai ler o código. O censo dos dois bancos está em
[`f69b-evidencias/censo/bancos-01-12.txt`](f69b-evidencias/censo/bancos-01-12.txt), com os instrumentos em
[`f69b-evidencias/instrumentos.sql`](f69b-evidencias/instrumentos.sql). Ali há só contagem, cargo, nome e texto de esquema,
configuração e hash.

**SHA de código congelado:** ⟨run de execução — nesta run nenhum commit toca `src/`, `scripts/` ou `supabase/`⟩.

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

As policies não mudam: muda o que as funções que elas chamam respondem. Todas chamam a função na forma InitPlan
(`(select f())`, `= any(array(select f()))`, `in (select … from unidades_de_escrita())`), conferida no catálogo vivo. O ramo
fica **dentro** da função, então a forma F59 da policy não muda (decisão 2).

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
| as formas Zod (`validators/admin.ts:30`) | `papelSchema = z.enum(Constants…papel_usuario)` em `convidarUsuarioSchema` e `editarUsuarioSchema` | `z.enum(CARGOS_CONCEDIVEIS)` nos dois | o banco recusa; a forma diz antes |
| o convite (`auth/convite.ts:119`; `actions/admin.ts:144`) | pedir dev sendo dev passa | pedir dev **sempre** recusa (a plataforma inclusive); a conta de plataforma como alvo recusa **sempre** (sai o `&& !souPlataforma` de `:130`/`:154`) | decisão 5; o banco é a autoridade, o app dá a mensagem |
| `PAPEIS`, `PAPEL_ROTULO`, `FORCA`, `exigirDev`, `/dev`, a paleta, o cabeçalho, a barra | `'dev'` = cargo de navegação | **não mudam**; `PAPEL_DESCRICAO.dev` é reescrita ("cargo do suporte do sistema; não se concede") | a plataforma navega como `'dev'` (o glossário da ajuda continua com 4 cargos — os testes exigem `== PAPEIS`) |
| a lista de usuários (`listarUsuarios`, `montar-lista-usuarios.ts:76`, `admin/usuarios/page.tsx:88-93`) | as 2 contas aparecem como "Desenvolvedor" | **sem mudança de código**: saem sozinhas (não são membros); "N com acesso ativo" cai 2; o aviso do Auth não muda | decisão 11 |
| os mapas de erro (`actions/erros.ts`, `supabase/erros-do-banco.ts`) | as frases do dev por trecho | + as 3 frases novas: "cargo Desenvolvedor não se concede", "conta do suporte do sistema não se gere por empresa", "não pode ser membro de empresa"; os trechos antigos ficam (rollback) | o app mostra a frase do banco, não o erro genérico |
| `rpc.ts` (o motivo de `papel_na_empresa`, `:194`) | "nem a plataforma" | o motivo é atualizado; a evidência continua um trecho do corpo vivo (`rpc-mapas-sql.test.ts`) | coerência do mapa |
| a ajuda (`usuarios-e-senhas.ts:61,84,142,143,213,231`; `acesso-e-sessoes.ts:57,109,121`) | diz que o Desenvolvedor concede o cargo e que há linhas dev na tabela | reescrita em linguagem de operador: o cargo é do suporte do sistema e não se concede; as contas do suporte não aparecem na lista | os `toContain` dos testes de ajuda só fixam rótulo e descrição derivados (conferir na execução) |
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
| `identidade_por_empresa.sql` (36 ✓) | `k_plataforma` dev em A; `k_dev_a`/`k_dev_b`; I20 "o dev conta" | `k_plataforma` só em `plataforma_admins`; I20 = a plataforma NÃO conta, e o admin único trava; I12 recusa `'dev'` | 12 mutações |
| `isolamento_tenant.sql` (14 ✓ + 37 `assert_zero_de`) | 9a: `empresas_do_membro()` da plataforma = {A}, pela membership | **9a passa a {A,B}**; +9b/9d da plataforma (todas as empresas e filiais); 10k/10l com `k_dev_a` → admin de A | 11 mutações (`f62-e-plataforma-…`[9f] e as dos conjuntos) |
| 7 roteiros com um dev-membro como ator (`conflito_filiais`, `dev_destrutivo`, `f36_detentor`, `integridade_alarme`, `storage_por_empresa`, `escrita_por_empresa`, `f62_rollback`) | `plantar_cargo(k_dev,'dev')` | `plantar_plataforma`; `f62_rollback.sql:91` planta conforme o estado da cadeia (roda ANTES do `F69B-desfaz`) | 7 pontos |
| `ledger_de_migracoes.sql` (6 ✓), `integridade_alarme.sql` (40 `assert_zero_de`) | um operador; um dev-membro em b1 | + a plataforma sem membership lê o resumo, o ledger e `dev_checagens`; o admin recebe 42501 em `dev_checagens`; o núcleo mede `operador_sem_filial` em B | — |
| `kit_motivo_da_empresa.sql` C8a | o md5 de cada peça do núcleo, a 7 = `0f9ab464…` | o md5 novo da peça 7; as outras 12 byte a byte | 1 constante |
| `integridade_tenant.sql` L4 | `04ec3c22…`, 45 funções fora da lista de exclusão | +**7** nomes nas duas listas `not in` (`e_plataforma`, `empresas_do_membro`, `empresas_de_escrita`, `empresas_de_admin`, `unidades_de_escrita`, `membros_guarda_dev`, `profiles_guarda_dev`); a constante é re-medida no CI | 45 → **38** funções |
| `catalogo_secdef.sql` (`k_secdef`, 81 nomes) | os 81 definer, nos dois sentidos, com a ACL | +1 nome (`plataforma_admins_fora_de_membros`); o DROP + CREATE de `existe_outro_admin_ativo` refaz a ACL (o aviso 6c) | 81 → **82** |
| `catalogo_policies.sql` | as 62 por nome e pela FORMA do predicado (`k_piso_papel` 19, `k_piso_colegas` = `profiles`, 6a-ter com o predicado EXATO de `profiles`) | **não muda**: nenhuma policy muda de texto | 62 |
| `seguranca_catalogo.sql` | RLS, invoker nas views, grants, EXECUTE revogado nos gatilhos | + o gatilho novo com EXECUTE revogado | — |
| `definer_sem_tenant.sql` (`k_escopo_ok`) | as definer com parâmetro de cliente se defendem | sem nome novo com parâmetro de cliente (a função nova é de gatilho); + o bloco da catraca | universo de hoje = ⟨medir no CI⟩ |
| `migrations-f38.test.ts` | `DA_F38` até a `0223`; `RECRIACOES_AUTORIZADAS` exaustiva por migration | + `0224`–`0230` em `DA_F38`; uma entrada por migration com EXATAMENTE as funções que ela recria (§8) | 7 entradas |
| os 12 roteiros de rollback `f6*_rollback.sql` | `\ir ../rollback/F69-desfaz.sql` (18 linhas) | `\ir ../rollback/F69B-desfaz.sql` ANTES de cada uma | 18 pontos + `rollback-f67b/f68/f68b/f69.test.ts` (que contam as ocorrências) |
| **novo** `f69b_rollback.sql` + `rollback-f69b.test.ts` | — | o ciclo aplicar → desfazer → reaplicar com DADO plantado (2 plataformas, 2 memberships dev, os vínculos), a impressão do catálogo de antes da `0224`, a idempotência, o encadeamento com o `F69-desfaz` | — |
| o injetor (`mutacoes.mjs`, teto 217 "sem folga", quarentena 2) | — | **18** mutações reescrevem funções recriadas aqui. **3** perdem o trecho literal e derrubam o IMPORT do catálogo inteiro (`:1370`, `:3670`, `:2281`). **8** usam `mutarFuncaoSemReplace` e quebram com `create or replace` (`:2544`, `:2559`, `:2574`, `:2589`, `:2604`, `:2714`, `:4430`, `:4528`). Mais 2 âncoras do `papel_atual` (`:2619`, `:2634`). Tudo no MESMO commit da migration que as muda; + as novas da decisão 15; teto 217 → N exato | 217 · 2 |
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
- o estado "expansão" (a membership dev ainda lá) é provado no CI dentro da transação do roteiro: a parte 1 do `F69B-desfaz`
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

Divergiu: mede-se de novo; persistindo, bloqueio.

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
1. a expansão inteira (`0224`–`0229`), com as memberships dev no lugar. As leituras saem iguais; só a trava e o cargo dev mudam de
   comportamento;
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

*O ensaio não tem plataforma* (fato 4). Lá a prova da plataforma é a fixture da decisão 9 da ordem: conta, perfil e
`plataforma_admins`, sem membership, criados e desfeitos dentro da transação.

**9. A simulação e a contração.** A `0230_contracao_plataforma_fora_de_membros.sql` é da classe `DESTRUTIVA` e faz, numa transação:
1. `set lock_timeout = '2s'`;
2. abre a janela oficial: `select set_config('estoque.gestao_usuarios', 'on', true)`. Sem ela, o `membros_guarda_dev` de hoje recusa
   apagar membership dev (42501). É o molde da `0153`;
3. e 4. — **o backup e o apagar, num comando só por tabela**, vínculos primeiro. O CTE é:
   `with alvo as (select … where <W>), copia as (insert into public.backups_migration (migration, tabela, coluna, chave,
   valor_anterior) select '0230_…sql', 'public.operador_filiais', c.key, <chave>, c.value from alvo t,
   jsonb_each(to_jsonb(t)) c returning 1) delete from public.operador_filiais … in (select … from alvo)`. Depois, o
   mesmo para `public.membros`. O formato:
   - um **par por coluna** (o contrato da F63: `coluna` + `valor_anterior`, nunca a linha inteira numa coluna só), com
     `jsonb_each(to_jsonb(linha))`;
   - a `chave` é o `id` da membership; nos vínculos é `empresa_id:membro_id:filial_id`, a PK composta.

   *Por que não o bloco canônico da F63.* O `classificar-migration.mjs` exige o bloco canônico ANTES de UPDATE/upsert/merge
   e **reprova** o bloco antes de um DELETE ("bloco de backup sem o comando que ele protege logo depois", medido com
   `conferirMigration`). Afrouxar o classificador é proibido. O CTE passa no classificador e garante, num só statement, que o
   conjunto copiado e o conjunto apagado são **o mesmo** (o `alvo` é avaliado uma vez). Fica registrado como o molde do
   DELETE com backup no Anexo F69B do RUNBOOK, com um teste de mesa da forma da `0230`.

   *Os números.* `backups_migration` está vazia nos dois bancos: a F69B é a **primeira** a gravar pares reais. São
   2 memberships × 6 colunas + 6 vínculos × as colunas de `operador_filiais` (o número exato é medido na execução). Valem a
   retenção mínima de 90 dias (o comentário da `0159`) e a regra "o `F69B-desfaz` roda antes do `F63-desfaz`" (que recusa
   apagar a tabela com pares);
5. fecha a janela;
6. reescreve o `membros_guarda_dev` e cria o gatilho simétrico;
7. `add constraint membros_sem_cargo_dev`;
8. `reset lock_timeout`.

*A contagem esperada:* os pares entram (2 memberships e 6 vínculos), `membros` cai 17 → 15 e `operador_filiais` cai
25 → 19.

*Antes do apply em produção, a simulação:* o MESMO texto do arquivo, precedido de `begin;`, seguido do bloco (7) da visão e das 13
checagens dentro da mesma transação, e de `rollback;`. O `raise exception` do bloco já aborta a transação; o `rollback;` é o cinto. A
simulação não usa `transaction_read_only`, porque ela escreve. É a **única escrita autorizada em produção fora dos applies**. Depois
dela confere-se, fora da transação:
- `membros` 17, `operador_filiais` 25 e `backups_migration` 0, inalterados;
- o catálogo inalterado (sem o CHECK, o md5 do TSV de funções igual).

Divergiu: a contração **não entra**, e é bloqueio.

*No ensaio* a contração apaga 0 linhas: não há dev nem plataforma. A prova é a contagem antes e depois, e as 8 linhas = 0 em
`backups_migration`.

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

*Um membro de A:*
- lê o nome da plataforma e não lê perfil de B;
- chamando uma função de conjunto, recebe só A, porque as funções de conjunto não têm parâmetro;
- chamando uma RPC de conta com `p_empresa` de B, recebe **42501**: a guarda é `e_admin_na(p_empresa)`, que é falso em B. É recusa,
  não vazio, porque o pedido é de escrita/gestão;
- chamando `contas_da_empresa(B)` ou `conta_por_email(B, …)`, também recebe 42501 (a guarda é a mesma).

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

Tudo é reescrito no MESMO commit da migration que muda o corpo, medido na mesa. O teto novo é exato (217 → N), escrito na ata
com o porquê. A quarentena fica abaixo de ⅓.

**16. O rollback e o encadeamento.** `supabase/rollback/F69B-desfaz.sql` faz duas partes, em ordem.

*Parte 1, desfaz a contração.* Só age se o CHECK existir; senão é no-op:
1. o `membros_guarda_dev` volta ao corpo da `0153`;
2. `drop trigger`/`drop function` do gatilho simétrico;
3. `drop constraint membros_sem_cargo_dev`;
4. abre a janela;
5. `insert into membros … select … from backups_migration` e depois os vínculos, **sempre de `backups_migration`, nunca de literal**,
   com `on conflict do nothing`;
6. fecha a janela.

*Parte 2, desfaz a expansão:* os corpos anteriores de cada uma das 16 funções, copiados do corpo vigente de antes da `0224`, conferido
no banco antes de escrever (memória "corpo vivo diverge do arquivo"). `existe_outro_admin_ativo` volta por DROP + CREATE **com** o
default. Os grants são refeitos.

*Idempotente nos dois estados:* só a expansão aplicada, ou expansão + contração. Roda **antes** do `F69-desfaz.sql`. Os dois em
sequência voltam à impressão do catálogo de antes da `0218`, provado em `supabase/tests/f69b_rollback.sql` + `rollback-f69b.test.ts`
(o molde da F69).

*Pelo SQL do painel*, sem depender do app: é o caminho se a plataforma ficar sem acesso (RUNBOOK, Anexo F69B).

**17. A trilha.** A contração não passa por RPC de gestão e **não grava** em `eventos_admin`: a trilha dela é `backups_migration` (as 8
linhas, com a migration de origem) e a ata. Uma linha de `eventos_admin` exigiria um autor, e a migration não tem sessão.

**18. As 13 checagens.** Medido na leitura do núcleo: nenhuma das 13 conta perfil sem membership, membership dev, vínculo de dev ou a
plataforma. As peças 4 e 5 comparam `profiles` × `auth.users`; a 7 filtra `papel = 'operador'`.

*O que se espera:* a contração muda **0** números, e a mudança da peça 7 muda 0 com uma empresa. A prova é medida: as 13 dentro da
simulação (decisão 9) e depois da contração. Nada de forma nova, nada sobe.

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

| # | Arquivo | Classe (a confirmar pelo classificador) | O que faz | Recria |
|---|---|---|---|---|
| **EXPANSÃO** — antes do deploy, com as memberships dev no lugar |
| 0224 | `0224_plataforma_sem_membership.sql` | RECRIACAO | `e_plataforma()` sem `membros` e sem a legada | `e_plataforma` |
| 0225 | `0225_piso_e_conjuntos_da_plataforma.sql` | RECRIACAO | o ramo da plataforma no piso e nos 4 conjuntos; `'dev'` fora das listas da membership | `papel_atual`, `empresas_do_membro`, `empresas_de_escrita`, `empresas_de_admin`, `unidades_de_escrita` |
| 0226 | `0226_perfis_da_plataforma_legiveis.sql` | RECRIACAO | `perfis_de_colegas()` com os 3 ramos | `perfis_de_colegas` |
| 0227 | `0227_ultimo_admin_sem_a_plataforma.sql` | SUBSTITUICAO de assinatura (DROP + CREATE, o mesmo nome e a mesma aridade, sem default) | a trava só com `'admin'`, sem default, NULL → false | `existe_outro_admin_ativo` |
| 0228 | `0228_cargo_dev_da_plataforma.sql` | RECRIACAO | as recusas de dev e de alvo plataforma; o `profiles_guarda_dev` por `plataforma_admins` | `exigir_gestao_de`, `vincular_conta`, `profiles_guarda_dev` |
| 0229 | `0229_observabilidade_sem_legada.sql` | RECRIACAO | as 5 de observabilidade sem a legada | `dev_checagens_integridade`, `ultima_migracao_aplicada`, `checagens_integridade_resumo`, `ledger_de_migracoes`, `checagens_integridade_nucleo` |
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

**A ORDEM DO ROLLBACK (regra 10 — o inverso do apply), também no rodapé de cada migration:**
1. o revert do PR de código e o deploy primeiro. A exceção: se a plataforma perdeu acesso, o banco vem primeiro;
2. `F69B-desfaz.sql` parte 1, que desfaz a `0230` e devolve as 8 linhas de `backups_migration`;
3. `F69B-desfaz.sql` parte 2, que desfaz da `0229` até a `0224`, nesta ordem;
4. só então, se for o caso, o `F69-desfaz.sql`.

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
- o bloco (1);
- o md5 de `qual`/`with_check` de TODAS as policies;
- o md5 do `prosrc` de TODAS as funções, com assinatura;
- as identidades, a autoria, as 13 checagens e a visão conta a conta;
- a régua da lista: o `k4` dos 14, o `k4` dos 14 menos os 2, e o (4t) dos dois;
- os advisors de segurança e de desempenho;
- `medir-rls.mjs` (F0/F4) com um membro comum, para a régua da decisão 2.

---

## 10. Portões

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

## 12. A revisão adversarial DESTE PLANO (01/12/2026)

⟨registrada depois da rodada — §12.1⟩

---

## 13. O que a run de execução faz, e em que ordem

1. Confere o §0. Fechada a F69: rebaseia esta branch na `main`, remede o fato 1 e refaz o §9.
2. Confere este plano contra o código do dia. Tudo o que mudou entra no §1, como divergência.
3. Frentes B → G, como a ordem.
