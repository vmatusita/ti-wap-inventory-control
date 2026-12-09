# PLAN-F71 — Os documentos alcançam o sistema

**Data:** 09/12/2026 · **Branch:** `f71-documentos-alcancam-o-sistema` · **Base:** `main` em `ca5e9ae3` (tag `v1.82.0`) ·
**Versão:** `1.83.0` · **Migration:** `0248` (a única) · **Ordem:** [`prompts/F71-documentos-alcancam-o-sistema-ultracode.md`](prompts/F71-documentos-alcancam-o-sistema-ultracode.md)
· **Ficha:** [`PLANO-MULTIEMPRESA.md`](PLANO-MULTIEMPRESA.md) §5, F71.

Este plano existe ANTES do primeiro commit que toca `supabase/`, `src/` ou `scripts/` (critério 2). Ele traz os 18 fatos
remedidos (§1), o "antes" (§2), a tabela das frases velhas (§3), os censos (§4), as dezesseis decisões (§5), a migration e a
ordem de rollback (§6), a ordem dos commits (§7) e o que fica fora (§8). Os censos completos, linha a linha, estão em
[`f71-evidencias/A-censo/`](f71-evidencias/A-censo/); este documento os resume e decide.

**SHA de código congelado:** `f5cf1055bf6ff9f9fc2d432bd73b6476a48776a3` (`f5cf1055`, 09/12/2026 ~15:50; recongelado: o 1º congelamento, `a965a160`, foi seguido pelo conserto do teto do `CLAUDE.md`, que mexe na trava `scripts/docs/claude-md-mapa.test.ts` — ata, item m — o último commit do PR que toca `src/**`, `scripts/**` ou `supabase/**`, depois da revisão adversarial e das correções dela; suíte inteira, lint, typecheck e build verdes na mesa sobre ele). Depois dele, neste PR, só documentação e evidência.

## §0 O que a medição achou e que muda a leitura da ordem

Nenhum achado é o "PARE" de verdade: não há diretório de topo novo nem aninhado novo além do fato 4. Os desvios:

| # | A ordem diz | A medição diz | O que esta fase faz |
|---|---|---|---|
| a | "5 filiais" (CLAUDE.md:3) | **6** filiais nos dois bancos, as 6 ativas (`antes-09-12.txt`) | o número sai do `CLAUDE.md` (é dado do banco, não contrato) |
| b | o registry tem 125 entradas | **124** (`versao: '` contado; a prévia renderizou 124 cartões) | nada: a contagem certa vai para a ata |
| c | o §2 e o §4 da `ARQUITETURA.md` já foram reescritos (22/09) | o **§4** foi (nota na L51); o **§2** não (4 frases erradas), e o **§4.5** (L226–242) e a L304 ainda descrevem o visualizador de antes da F68 | o censo da decisão 7 corrige o que sobrou |
| d | a ajuda cita "É operador da WAP? Entrar com sua conta" (`acesso-e-sessoes:146`) | a tela **não** diz isso: o rodapé real está em `src/components/relatorios/acesso-form.tsx:64-68`; e `comecar.test.ts:386` asserta a frase errada contra o próprio texto da ajuda (circular) | a ajuda cita o rótulo real; a asserção passa a ler o FONTE da tela (mais forte) |
| e | — | `usuarios-e-senhas.ts:253` diz "duas abas"; desde a F70C são **três** (`abas-usuarios.tsx:19-29`) | corrigido junto com a prosa da aba "Domínios" |
| f | a guarda proposta é `p_empresa = any (array (select public.empresas_do_membro()))` | a asserção **4** de `supabase/tests/definer_sem_tenant.sql` exige que toda função de `k_escopo_ok` chame uma das **cinco primitivas por empresa** (`k_primitivas_por_empresa`); `empresas_do_membro` não é uma | a guarda é `papel_na_empresa(p_empresa) is null → 42501` (decisão 1); nenhum catálogo afrouxa |
| g | ~587 entradas em `DECISOES.md` | **584** cabeçalhos `## AAAA-MM-DD · …` e mais um punhado de cabeçalhos `## ` de forma antiga (sem data na frente) | o índice trata as duas formas (decisão 9) |
| h | `src/lib` tem 25 diretórios de topo | **26** (o `types/` conta: o mapa o cita como `types/database.ts`); todos no mapa | a trava conta os 26 |
| i | `sem-sigla.test.ts`: "`WAP0001234` não casa" o padrão | o `PADRAO_SIGLA` de hoje **casa** `WAP0001234` (é o caso "a máscara de exemplo casa" do próprio teste) | a trava do registry usa o padrão como está — mais estrita (decisão 4); a regra da ajuda retira o exemplo de patrimônio ANTES de testar o padrão (decisão 12) |
| j | `src/components`: "os topos batem com o mapa" | o mapa não lista os topos de `src/components` (diz "um diretório por área, espelha app/") | a trava do mapa exige os 12 nomes no mapa (decisão 10) |

## §1 Os 18 fatos, remedidos (09/12/2026, 13:30–14:40)

| Fato | Escrito na ordem | Medido | Divergência |
|---|---|---|---|
| 1 o estado | `main` em `ca5e9ae3`, tag `v1.82.0`, última migration `0247` | `origin/main` = `ca5e9ae3` = `v1.82.0^{commit}`; a branch tem só o commit da ordem (`af63a3f5`); 246 arquivos de migration, o último `0247_suporte_do_sistema.sql`; os dois ledgers com `suporte_do_sistema` por último | nenhuma |
| 2 a ficha e as notas | ficha em `PLANO-MULTIEMPRESA.md:2427`, ~35 frases em notas | a tabela do §3 (o censo `frases-velhas.md`) | ver §3 |
| 3 o `CLAUDE.md` da raiz | 107 linhas, 14.298 bytes; a linha 1 com "(5 filiais)"; o "Modelo de acesso" de antes da virada | 107 linhas, **14.298** bytes; as 8 descrições do censo (`A-censo/revogadas-claude-md.md`) | o número de filiais (a) |
| 4 o mapa | `r/` e `api/` fora do mapa; `relatorios/acesso` como rota de topo; 15 aninhados no disco × 14 na lista (falta `src/lib/relatorios/montagem`) | `src/app`: `(app)/ api/ auth/ login/ r/`; 15 aninhados (`git ls-files '*CLAUDE.md'` = 16 com a raiz); falta só `src/lib/relatorios/montagem/CLAUDE.md` | (h) e (j) |
| 5 a spec | 486 linhas, "v1.1 · 09/07/2026", "nenhum código gerado ainda" | 486 linhas, 127.121 bytes; a L5 com "**nenhum código gerado ainda**"; o placar por seção no §4.1 | nenhuma |
| 6 a `PLANEJAMENTO.md` | 180 linhas, "v1.0 · 09/07/2026" | 180 linhas; última mudança em git 14/07/2026; 13 frases ou blocos errados/envelhecidos (`A-censo/planejamento-arquitetura.md`) | nenhuma |
| 7 a `ARQUITETURA.md` | §2 e §4 reescritos em 22/09 | só o §4 (c) | (c) |
| 8 o `docs/README.md` | 370 linhas; 15 linhas vivas; o "Histórico" em dois parágrafos de 9.674 e 5.154 caracteres | 370 linhas; a tabela viva com 15 linhas | nenhuma |
| 9 a `DECISOES.md` | 15.992 linhas, ~587 entradas, 143 arquivos a citam | 15.992 linhas; 584 `## 20…`; **143** arquivos de `src/ supabase/ scripts/` citam `DECISOES.md` | (g) |
| 10 a página Versões | 138 linhas; registry com 1.519 linhas e 125 entradas; WAP 20×, Linhares 2, Matriz 1, Stefanini 1 | 138 e 1.519 linhas; **124** entradas; WAP 20× em 15 linhas de 12 entradas, Linhares 2, Matriz 1, Stefanini 1 (`A-censo/versoes.md`) | (b) |
| 11 a data de entrada | `empresas` sem policy; WAP criada pela `0152` em 22/09/2026; o contexto não devolve data | `empresas` deny-all; `created_at` = **2026-09-22** (America/Sao_Paulo) nos DOIS bancos; 1 empresa em cada; `contexto_com_marca` sem data; `versoes_visiveis_desde` ausente nos dois | nenhuma: a regra da origem é necessária (decisão 1) |
| 12 a ajuda e a F70C | 39 arquivos, ~6.000 linhas; `DOMINIOS_TEXTO` em 6 arquivos de conteúdo e 3 testes; sem prosa de "Tirar" e da aba | os 6 arquivos de conteúdo (12 interpolações em 10 frases) e os 3 testes (`A-censo/ajuda-texto.md`, tabela 1) | (e) |
| 13 "WAP" como empresa na ajuda | ~14 linhas em 8 arquivos | 37 ocorrências de "WAP" no conteúdo da ajuda: 11 frases com "WAP" como nome da empresa + o rótulo errado (d); o resto é exemplo de patrimônio (`A-censo/ajuda-texto.md`, tabela 2) | (d) |
| 14 `sem-sigla.test.ts` | `ISENTOS` com `src/lib/ajuda/`; `PERMANENTES` = 3 | idem | (i) |
| 15 o espelho | `DOMINIOS_OPERADOR` = o seed da `0218`; `auth/CLAUDE.md:10` "só para a ajuda (até a F71)" | idem; mais 4 testes fora da ajuda tocam os exports (`A-censo/ajuda-texto.md`, 1c) | nenhuma |
| 16 as frases revogadas | por `grep -F`, por documento | o censo normalizado (caixa, acento, crase) com classe DESCRIÇÃO × CITAÇÃO × AMBÍGUA, no §4.6 | os números do `grep -F` da ordem eram brutos; o §4.6 traz os classificados |
| 17 a linha de base | CI da F70C: 348 arquivos, 10.544 casos, 85 roteiros/1.746 asserções, injetor 243/243 | a contagem "antes" da mesa sai na Frente B (primeira suíte completa); o injetor `toBeLessThanOrEqual(243)` em `mutacoes.test.mts:418` | — |
| 18 as pendências do Johnny | cadastro público, senhas no formato antigo, `VIEW_SESSION_SECRET`, #103, #84 | idem; só lembrete no relatório | nenhuma |

## §2 O "antes" (só leitura, antes de qualquer apply)

- **Os dois bancos** (13:59–14:00): [`f71-evidencias/antes/antes-09-12.txt`](f71-evidencias/antes/antes-09-12.txt), pelos
  instrumentos de [`f71-evidencias/instrumentos.sql`](f71-evidencias/instrumentos.sql). Catálogo em paridade (145 funções,
  91 `security definer`, md5 das funções e das 62 policies iguais); 1 empresa, criada em 2026-09-22 nos dois; 6 filiais
  ativas; as 13 checagens nos números travados da F70C (produção: `backup_orfao` 12, `arquivo_termo_orfao` 3,
  `conflito_entre_filiais` 54, `detentor_em_estado_sem_dono` 1, o resto 0; ensaio: `operador_sem_filial` 1); a 14ª: produção 0,
  ensaio 1. Advisors de segurança iguais nos dois (58 `authenticated_security_definer_function_executable`, 2 `anon_…`).
- **O tempo por rota**: a régua escrita às 13:56:28 ([`regua-de-tempo.md`](f71-evidencias/antes/regua-de-tempo.md)), o
  "antes" medido das 13:56:37 às 13:58:58 ([`tempo-antes.json`](f71-evidencias/antes/tempo-antes.json), 22 rotas, com
  `/versoes`, `/ajuda/usuarios-e-senhas` e `/ajuda/acesso-e-sessoes` acrescentadas ao `medir.mjs` ANTES de medir).
- **As fotos "antes"**: a prévia estática `scripts/design/previa-f71.tsx` (dublês fictícios — a "Empresa Alfa", sigla ALF,
  e um admin "Fulano de Tal" em `@exemplo.test`), 5 cenas × 2 temas × 2 larguras = 20 PNGs + 10 HTMLs +
  `medidas.json` em [`f71-evidencias/antes/fotos/`](f71-evidencias/antes/fotos/). Versões: 124 cartões.

## §3 A tabela das frases velhas

O censo completo (com as fontes de cada célula) está em [`f71-evidencias/A-censo/frases-velhas.md`](f71-evidencias/A-censo/frases-velhas.md). As tabelas abaixo são as dele, sem corte; o §3.7 resolve as três pendências que ele deixou.

#### §3.1 Tabela 1 — as frases que as notas mandam corrigir

| N | nota de origem (fase, linha do PLANO) | frase velha literal | onde aparece HOJE | verdade hoje (fonte conferida) | destino |
|---|---|---|---|---|---|
| N01 | F67 (1), PLANO:2440 · F69B (1), PLANO:2471 | "quatro cargos em hierarquia estrita `dev ⊃ admin ⊃ operador ⊃ consulta`" | CLAUDE.md:66 · ESPEC:59 ("quatro cargos"), :69 (título §3.1), :75 · ARQ:80 (título §4.1), :85 · README.md:65 | O cargo é POR EMPRESA: `papel_na_empresa(p)` (mig 0185:39). Concedíveis são três, `admin ⊃ operador ⊃ consulta` (`CARGOS_CONCEDIVEIS`, `src/lib/auth/CLAUDE.md:76-83`); `membros` não guarda `dev` (CHECK `membros_sem_cargo_dev`, mig 0230:193). `dev` é o cargo de NAVEGAÇÃO da plataforma, dado pelo ramo `e_plataforma()` (mig 0225:37), e não se concede por tela, convite nem RPC (mig 0228:56,75). | **→ CORRIGIR_NO_LUGAR** (raiz: uma linha + ponteiro ADR §23, :881); ESPEC/ARQ/README corrigem no lugar |
| N02 | F67 (2), PLANO:2441 · F69B (4), PLANO:2475 | "dev/admin escrevem em todas as filiais" | CLAUDE.md:66 · ESPEC:81-83 ("todas as filiais" nas colunas Desenvolvedor/Administrador), :93 · ARQ:99 ("dev e admin escrevem em todas as filiais DA EMPRESA") | O ADMIN escreve em todas as filiais da SUA empresa: `pode_escrever_unidade` testa a empresa da filial antes do cargo (mig 0185:112). A PLATAFORMA escreve em todas as empresas pelo ramo `e_plataforma()` de `empresas_de_escrita`/`unidades_de_escrita` (mig 0225:85,133, ramo em :100,:155). Nenhum membro é `dev` (mig 0230:193). | **→ CORRIGIR_NO_LUGAR** |
| N03 | F67 (3), PLANO:2442-2444 · F69B (3), PLANO:2474 | "`e_admin()` = admin OU dev; `e_dev()` = só dev; `pode_escrever()` = escreve algo no acervo" | CLAUDE.md:66 · ESPEC:104 (cita `e_dev()`) · ARQ:125 (já diz "saiu na F67") | `e_dev()` saiu: `drop function public.e_dev();` (mig 0193:59). `e_admin()`/`pode_escrever()` são o PISO, válidos só pareados numa policy (ARQ:120-126; exemplo mig 0175:44-51). Quem decide nas definer: `e_admin_na`/`e_dev_na`/`pode_escrever_na` (mig 0185:62,72,82); depois da 0230 só a plataforma passa em `e_dev_na`. | **→ PONTEIRO** (ARQ §4.2, :112-134, aberta e conferida: diz isso); ESPEC:104 corrige no lugar |
| N04 | F67 (4), PLANO:2444-2446 · F69 (4), PLANO:2464-2465 · F70C ficha, PLANO:2296-2297 · RELATORIO-F70C §15, :732 | "**Só o dev:** trocar e-mail, apagar conta (perfil arquivado + conta removida do Auth), encerrar sessões" | CLAUDE.md:66 · ESPEC:87 · ARQ:145-149 (título "O que só o `dev` faz"), :160-161 | A guarda é `e_dev_na(p_empresa)` (apagar: mig 0189:~265-267; encerrar: mig 0189:322-323; trocar e-mail: mig 0220:184) e, sem membro `dev` (mig 0230:193), só a plataforma passa. Conta que também é de outra empresa: só a plataforma (mig 0189:273; mig 0220:187-188). O e-mail novo precisa ser de domínio aceito pela empresa (mig 0220:192). | **→ CORRIGIR_NO_LUGAR** |
| N05 | F69B (2), PLANO:2472-2473 | "conceder/revogar o cargo dev" | CLAUDE.md:66 · ESPEC:88, :97 · ARQ:149 ("conceder/revogar o próprio cargo dev") | Não é ação de ninguém. `exigir_gestao_de`/`vincular_conta` recusam o pedido `'dev'` e o alvo de plataforma (mig 0228:56,75). A plataforma se concede e se tira só por migration (`supabase/CLAUDE.md:158`). | **→ CORRIGIR_NO_LUGAR** |
| N06 | F69B (2), PLANO:2473-2474 | "**ninguém age sobre o próprio acesso**, nem o dev" (falta o par "ninguém gere a conta da plataforma por empresa, nem a própria plataforma") | CLAUDE.md:66 · ESPEC:96 · ARQ:162-163 | A 1ª metade continua verdade. O par: `vincular_conta` recusa a conta da plataforma a quem não é plataforma (mig 0220:99), a gestão por empresa recusa o alvo de plataforma (mig 0228), e `membros` recusa membership de plataforma (mig 0230:162, gatilho + CHECK). | **→ CORRIGIR_NO_LUGAR** (acrescentar o par) |
| N07 | F67 (5), PLANO:2447-2448 | "a **mesa de conflitos entre filiais** (`/pendencias`)" | CLAUDE.md:66 · `src/lib/pendencias/CLAUDE.md:3` · ESPEC:229 · README.md:63 | O conflito é entre filiais DA MESMA empresa; o mesmo par em duas empresas não é conflito. A RPC recebe `p_empresa` e recusa ativo de outra (mig 0191:18-19; ARQ:218-220). | **→ CORRIGIR_NO_LUGAR** (raiz: "da mesma empresa"); `pendencias/CLAUDE.md:3` é o nome da mesa, continua |
| N08 | F67, regra 2, PLANO:2448-2450 | "a linha cujo par já existe em OUTRA filial … (identidade do ativo é **por filial**) … cadastro manual e edição de ficha seguem recusando par de qualquer filial" | CLAUDE.md:32 · ESPEC:417-418 · README.md:63 ("Desde a F24 a identidade é **por filial**") | Cadastro manual recusa par em todas as unidades DA EMPRESA do cadastro (`alcanceDaRecusaManual`, `src/lib/ativos/identidade.ts:85-95`). O par em outra EMPRESA não é o mesmo equipamento (idem :88-89). O import só gera conflito entre filiais da mesma empresa (mig 0191). | **→ CORRIGIR_NO_LUGAR** (regra 2 com a empresa, sem renumerar) |
| N09 | F67B, PLANO:2451-2453 | "descrevem os dois buckets por CARGO" (no texto: ESPEC:365 "Só o operador autenticado acessa"; ESPEC:421 "bucket privado `backups-import`"; ARQ:136 "o termo e o `.docx` também são matéria de filial (`0069`)") | ESPEC:365, :421 · ARQ:35, :136 | `termos` decide pela LINHA de `termos_gerados` (membro ativo da empresa dela; escrita por `pode_escrever_termo(empresa_id, ativo_ids)`; contração mig 0198). `backups-import` decide pela EMPRESA DO CAMINHO (`empresa_do_caminho_backup` + `empresas_de_admin()`; mig 0194-0199). Fonte: `supabase/CLAUDE.md:194-199`, ADR §18 (:426). | **→ CORRIGIR_NO_LUGAR** (ESPEC); ARQ §4 vira PONTEIRO para ADR §18 (aberta: diz isso) |
| N10 | F67B, PLANO:2453-2455 | "*Este arquivo é de outra empresa ou não existe mais.*" — "decidir se a ajuda a explica quando ela existir" | Em nenhum dos 21 arquivos (0 ocorrências). Na ajuda: 0 ocorrências fora de teste. Existe em `src/lib/supabase/erros-do-banco.ts:347` e já é citada na versão `src/lib/versoes/registry.ts:147` | A recusa só aparece com uma segunda empresa (PLANO:2454). As decisões 09/12-5 a 09/12-7 da ordem F71 (`docs/prompts/F71-…md:44-66`) não respondem a este item. | **→ PENDENCIA** — pergunta abaixo (§6) |
| N11 | F67B, PLANO:2455-2457 | "**Zona destrutiva** … ferramentas NOMEADAS" (ganhou a limpeza de `.docx` sem registro, que o mapa da raiz não cita) | CLAUDE.md:66 · ARQ:187-190 (lista sem a limpeza) · ESPEC:102 (lista sem a limpeza) | A ferramenta existe e é nomeada: `registrar_limpeza_termos_sem_linha` (mig 0204:90), só a plataforma (mig 0204:108-109), o cartão "Arquivos de termo sem registro" em `src/app/(app)/dev/destrutivo/page.tsx:157`. "Ferramentas NOMEADAS, SQL fixo" continua verdade. | **→ CONTINUA_VERDADE** (raiz); ARQ:187-190 e ESPEC:102 acrescentam a ferramenta (corrigir no lugar) |
| N12 | F67C → F71, PLANO:1275-1276 | (omissão) "O `CLAUDE.md` da RAIZ ainda não fala do fim do default" | CLAUDE.md: 0 ocorrências de `empresa_id` e de "default" | Nenhuma `empresa_id` tem default: mig 0205:25-27, 0206, 0207. Toda escrita diz a empresa (`supabase/CLAUDE.md:66`); o `Insert` do `database.ts` exige `empresa_id` (`src/lib/auth/CLAUDE.md`, item `empresa-legada.ts`). | **→ PONTEIRO** (ADR §19, :494, aberta: diz isso; e `supabase/CLAUDE.md`) |
| N13 | F68 → F71, PLANO:1412-1414 · F68B (3), PLANO:1584-1585 | "**Visualizador** = senha (`admin/senhas`, hash `scrypt` **nativo** — proibido lib de hash)" | CLAUDE.md:66 · ESPEC:67, :184 ("hash (scrypt)"), :383 · ARQ:34 ("hash scrypt"), :228-229 | A senha é bcrypt do `pgcrypto`, criada e conferida DENTRO do banco: `extensions.crypt(p_senha, extensions.gen_salt('bf', …))` (mig 0211:80), `extensions.crypt` na porta (mig 0212:163). As scrypt de antes da F68 não abrem a porta (mig 0211:16,105; `src/lib/actions/senhas.ts:25`). "Proibido lib de hash" continua (nenhuma lib de hash em `package.json`). | **→ CORRIGIR_NO_LUGAR** |
| N14 | F68 → F71, PLANO:1413 · F68B (3), PLANO:1586-1587 | "→ cookie httpOnly, só `/relatorios/**`" | CLAUDE.md:66 · ESPEC:67, :383 · ARQ:229 · PLAN:137 ("cookie de visualização (a partir da F3) não abre rota de operação") | O cookie é `wap_porta` (`src/lib/auth/porta-rotas.ts:19`), `path` `/r/<slug>` (idem :41), token opaco cujo sha-256 fica no banco, vencendo em 24 h (mig 0212:177; leitura :299). `/relatorios/**` sem operador responde 308 para a porta da WAP (`src/lib/supabase/proxy.ts:161-172`). | **→ CORRIGIR_NO_LUGAR** (PLAN:137 é definição de pronto de julho, ver o censo do PLANEJAMENTO) |
| N15 | F68 → F71, PLANO:1413-1414 · F68B (3), PLANO:1587-1588 | "As queries dele rodam no servidor com o client administrativo (`resolverAcessoRelatorio`)" | CLAUDE.md:66 · ARQ:231-234 · ESPEC:67 ("com queries rodando no servidor") · `src/lib/itens/CLAUDE.md:24-26` (o visualizador "veria o slug cru") | `resolverAcessoRelatorio` responde só ao operador, com o client de sessão (`src/lib/auth/acesso.ts:524-528`). A porta usa o client `anon` sem cookie, só as duas funções (`grant execute … to anon`, mig 0212:428-429; mig 0216:475), lidas por `fonte-porta.ts` (`src/lib/relatorios/montagem/CLAUDE.md:18-20`). | **→ CORRIGIR_NO_LUGAR** (raiz, ARQ §4.5, `itens/CLAUDE.md:24-26`) |
| N16 | F68B (3), PLANO:1589-1591 | "esse client e a anon key nunca chegam ao navegador dessa sessão" | CLAUDE.md:66 · ARQ:233-234 ("nunca a anon key para sessão de senha") | A chave `anon` é pública por desenho; o que vale é o que ela alcança, exatamente as duas portas (ADR §21.2, :681; lista fechada `k_secdef_anon`, `supabase/CLAUDE.md:74`). | **→ PONTEIRO** (ADR §21, :648, aberta: diz isso) |
| N17 | F68B (1), PLANO:1581-1583 | "src/app/login\|auth\|relatorios/acesso   rotas públicas (login, convite, senha de acesso)" (o mapa não tem `src/app/r/**`) | CLAUDE.md:73 | Não há `src/app/relatorios`. A rota antiga mora em `src/app/(app)/relatorios/acesso/page.tsx` e vira 308 (`proxy.ts:161-172`). A porta é `src/app/r/[empresa]/relatorios/{acesso,(sessao)/[filial],gerados}` (ls). | **→ CORRIGIR_NO_LUGAR** |
| N18 | F68B (2), PLANO:1583-1584 | A lista de aninhados (14 nomes) sem `src/lib/relatorios/montagem` | CLAUDE.md:87 | No disco há 15 `CLAUDE.md` aninhados (git ls-files); `src/lib/relatorios/montagem/CLAUDE.md` existe (31 linhas). | **→ CORRIGIR_NO_LUGAR** |
| N19 | F68B (4), PLANO:1591-1592 | "duas portas" (não nomeia a superfície pública por empresa) | CLAUDE.md:66 · ESPEC:55 · ARQ:49 (título §4) · README.md:65 | "Duas portas" = login × senha continua verdade (`docs/ONBOARDING.md:95`). A porta da senha é por empresa (`/r/<slug>`), e `anon` tem só as duas funções (mig 0212:428-429). | **→ PONTEIRO** (ADR §20, :567, aberta: diz isso) + uma linha na raiz |
| N20 | F68B (5), PLANO:1593-1594 | "Escrita **sempre** via Server Action + Zod; leitura via `src/lib/queries/`." (falta a irmã: a montagem nunca importa `@/lib/supabase/*` em runtime; `queries/**` fora do fecho de `/r/**`) | CLAUDE.md:62 | A porta lê por `fonte-porta.ts` + `lerPorta` (`src/lib/supabase/publico.ts`), não por `queries/`; a regra e a trava (`fronteira-viewer.test.ts`) estão em `src/lib/relatorios/montagem/CLAUDE.md:10-11`. | **→ PONTEIRO** (o aninhado da montagem, quando entrar na lista, N18) |
| N21 | F68B (6), PLANO:1594-1596 | `README.md:26` e `src/lib/auth/CLAUDE.md:31-33` citando `VIEW_SESSION_SECRET`/`wap_view` | README.md: 0 ocorrências (a tabela de variáveis, :20-26, não as tem). `src/lib/auth/CLAUDE.md:98-103`: só como REMOVIDO | Já alcançados: `view-cookie.ts` removido na F68B, `senha-sessao.ts` na F68 (`src/lib/auth/CLAUDE.md:98-105`; `ls src/lib/auth` não os tem). | **→ CITACAO_HISTORICA** (nada a fazer) |
| N22 | F69 (1), PLANO:2460-2461 · F70C ficha, PLANO:2296 · RELATORIO-F70C §15, :732 | "**Login** = domínios corporativos (`src/lib/auth/dominios-email.ts`)" | CLAUDE.md:66 · ESPEC:59, :66, :383 · ARQ:38, :82-84 · README.md:65 | Os domínios são da EMPRESA: `empresa_dominios` (mig 0218:57), lidos por `dominios_da_empresa` (mig 0244:36), escritos só pela plataforma (mig 0244:62,73,108). O gatilho lê a tabela (mig 0222). `dominios-email.ts` é só o retrato da WAP para a ajuda (`src/lib/auth/CLAUDE.md:10-18`). | **→ CORRIGIR_NO_LUGAR** |
| N23 | F69 (2), PLANO:2461-2463 | (omissão na raiz) o convite cria o vínculo; `handle_new_user` cria só o perfil; quem se cadastra por fora nasce sem vínculo | Raiz: nada. ARQ:84-85 ("trava no trigger `handle_new_user`, migration `0041`") · ESPEC:66 | `vincular_conta` cria a membership na empresa do convite (mig 0220:43; reabre o encerrado, mig 0245:77). `handle_new_user` cria só o perfil (mig 0223:20). A trava de domínio do gatilho é a mig 0222, não a 0041. | **→ PONTEIRO** (ADR §22, :758, aberta: diz isso); ARQ:85 corrige a migration citada |
| N24 | F69 (3), PLANO:2463-2464 | "desativado/arquivado não lê nem escreve — vale no request seguinte" | CLAUDE.md:66 · ESPEC:95 ("`profiles.ativo = false` + ban no Supabase Auth") | Continua verdade: a membership fecha o acesso (ARQ:96-98; §4.6, :244+). Mas o bloqueio de login do Auth só entra quando a conta fica sem vínculo ativo em empresa nenhuma (ADR §22.2 item 4, :790-792; `login_bloqueio_desejado`, mig 0246:26). `profiles.ativo` está congelado desde a F62 (`src/lib/auth/CLAUDE.md`, "Cargo NUNCA vem…"). | **→ CONTINUA_VERDADE** (raiz); ESPEC:95 corrige no lugar |
| N25 | F69 (5), PLANO:2466 | (omissão) "o link de acesso de conta compartilhada só a plataforma gera" | Nenhum dos 21 arquivos (0 ocorrências de "link de acesso" na raiz, ESPEC e ARQ) | ADR §22.2 item 4 (:790-791); a decisão é `decidirLinkDeAcesso` (`src/lib/auth/CLAUDE.md`, item `convite.ts`). | **→ PONTEIRO** (ADR §22) |
| N26 | F69 (6), PLANO:2466-2467 · F69B (5), PLANO:2476-2477 · F70C origem, PLANO:2327-2328 ("e o recorte universal na spec") · F69B, PLANO:2478-2479 (nome da plataforma) | "**Todo logado ATIVO lê tudo**" | CLAUDE.md:66 · ARQ:92 · ESPEC:79, :92 ("nenhum recorte de leitura foi criado") · README.md:65 ("Todo perfil ativo **lê** tudo") | A leitura é da empresa: as policies pareiam o piso com `empresa_id = any(array(select empresas_do_membro()))` (mig 0175:40-41). A plataforma lê tudo pelo ramo `e_plataforma()` (mig 0225:62,76). Perfis são lidos por colega (`perfis_de_colegas`, mig 0221:27), com o nome da plataforma legível a todo membro (mig 0226:14-15). A tela lê só a empresa escolhida (`contexto_com_marca`, mig 0238:26; ADR §24). | **→ CORRIGIR_NO_LUGAR** |
| N27 | F69B (6), PLANO:2477-2478 | "o sistema nunca fica sem alguém de nível administrador ativo (Desenvolvedor **conta** nessa contagem)" | ESPEC:96 (raiz: 0 ocorrências) | `existe_outro_admin_ativo(uuid, uuid)` conta só `admin` ativo na empresa; a plataforma não conta (mig 0227:31; `src/lib/auth/CLAUDE.md:145-147`; `supabase/CLAUDE.md:154`). | **→ CORRIGIR_NO_LUGAR** (ESPEC) |
| N28 | F70B (1), PLANO:2485-2487 | "**'Filial' fica**" (o vocabulário; "unidade" só com pedido de cliente) | ESPEC:205 ("filial" no sistema = "unidade"/"site" nas planilhas) | Decisão 08/12-2, herdada pela ordem F71 (`docs/prompts/F71-…md:68`). Nada a trocar. | **→ CONTINUA_VERDADE** |
| N29 | F70B (2), PLANO:2487-2488 | "A cara da empresa entra na spec" (no texto de hoje: ESPEC:1 "Sistema de Controle de Estoque TI — WAP"; ESPEC:207 "`PREFIXO + 7 dígitos`") | ESPEC:1, :207 | Sigla (mig 0237), cor e régua `patrimonio_digitos` (mig 0152:85), `emite_termo` e marca pela `contexto_com_marca` (mig 0238:26); a cor veste só a moldura; nome do sistema e crédito são do produto (`src/lib/identidade/sistema.ts:23`); termo só para empresa com modelo (mig 0192; ARQ:222-224). | **→ CORRIGIR_NO_LUGAR** (ESPEC) |
| N30 | F70B (3), PLANO:2488-2490 | "Patrimônio no formato canônico (`WAP0004491`)" | CLAUDE.md:64 · ESPEC:207 · ARQ:29 | A régua é da empresa: `patrimonio_digitos smallint not null default 7` (mig 0152:85); o prefixo de exemplo é a sigla, com recuo `AB` (`formatoPatrimonio`, `src/lib/patrimonio.ts:47-51`). | **→ CORRIGIR_NO_LUGAR** |
| N31 | F70B (4), PLANO:2490-2491 | "`contexto_da_sessao`" | ARQ:62 ("O banco decide qual é (`contexto_da_sessao`, `0231`)"), :68 · `src/lib/auth/CLAUDE.md:136`, :167 · `supabase/CLAUDE.md:52` | `drop function public.contexto_da_sessao(uuid);` (mig 0241:20); hoje é `contexto_com_marca` (mig 0238:26). `auth/CLAUDE.md:136` já diz isso; :167 e `supabase/CLAUDE.md:52` são histórico de migration/rollback. | **→ CORRIGIR_NO_LUGAR** (ARQ:62, tempo presente); os outros são CITACAO_HISTORICA |
| N32 | F70B (5), PLANO:2491-2492 | "a cara da empresa: F70B" (nota de escopo da emenda F70) | Fora do conjunto: `docs/MATRIZ-REGRAS.md:1716-1717` | A F70B foi entregue (o ADR §25 existe, :1075). | **→ CITACAO_HISTORICA** |
| N33 | F70C ficha, PLANO:2297-2298 · RELATORIO-F70C §15, :732-733 | "a ajuda dos domínios virou retrato da WAP (`dominios-email.ts` é o espelho só dela)" | Fora do conjunto: 6 arquivos da ajuda importam `dominios-email` (`src/lib/ajuda/conteudo/{acesso-e-sessoes,administracao,limites-e-atalhos,mensagens-de-erro,problemas-import-e-acesso,usuarios-e-senhas}.ts`) | A lista que vale é a da empresa (N22). A ordem decidiu apontar para a aba "Domínios" (decisão 09/12-6, `docs/prompts/F71-…md:54-56`). | **→ CORRIGIR_NO_LUGAR** (ajuda) |
| N34 | F70C ficha, PLANO:2298-2299 · RELATORIO-F70C §1.4 :156-157 e §15 :732-733 | (omissão) "'Tirar da empresa' e a aba 'Domínios' faltam na ajuda de usuários" | Ajuda fora de teste: 0 ocorrências de "Tirar da empresa"; 0 de "aba Domínios". ESPEC: 0 ocorrências das duas (o §3 não tem o vínculo encerrado) | Existem: `tirar_da_empresa` (mig 0245:28), `encerrado_em` (mig 0242:25), domínios por tela (mig 0244); estados em ARQ §4.6 (:244-265). | **→ CORRIGIR_NO_LUGAR** (ajuda, 09/12-6; ESPEC §3) |
| N35 | Ficha F71, PLANO:2435 | "`ARQUITETURA.md` §2 e §4 ainda afirmam 'nível único, sem papéis' e 'policies `USING (true)`'" | ARQ:51 (só como citação, dentro da nota "Reescrito em 22/09/2026") · ESPEC:71 (a revogação) | Já corrigido em 22/09/2026 (ARQ:51). Divergência medida: o resto do §2 e do §4 carrega OUTRAS frases revogadas (ver §4 deste arquivo). | **→ CITACAO_HISTORICA** |
| N36 | Ficha F71, PLANO:2437 | "`versoes/page.tsx:12` declara leitura livre para qualquer perfil ativo" | Fora do conjunto: `src/app/(app)/versoes/page.tsx:15-16` ("Leitura livre para qualquer perfil ativo, do Consulta ao dev") | Respondida pela decisão 09/12-5 (cada empresa vê desde que entrou, a de origem vê tudo, a plataforma vê tudo; `docs/prompts/F71-…md:44-53`). O PLANO §10 item 4 (:2727) segue escrito como aberto. | **→ CORRIGIR_NO_LUGAR** (o comentário da página, com o filtro) |
| N37 | Ficha F71, PLANO:2437 | "*'o botão Ver as 5 filiais'*, *'estoque em Linhares'*" | Fora do conjunto: `src/lib/versoes/registry.ts:610` ("Ver as 5 filiais"), :595 ("Linhares") | São entradas passadas do histórico. A decisão 09/12-5 mantém o que a empresa de origem já vê; só as entradas da `1.83.0` em diante saem sem nome de cliente, com trava (`docs/prompts/F71-…md:45-46`). | **→ CITACAO_HISTORICA** |

---

#### §3.2 Tabela 2 — o `CLAUDE.md` da RAIZ, frase a frase, fora das notas

Lidas as 107 linhas. Entram aqui só as frases velhas que nenhuma nota listou; as que as notas listaram estão na Tabela 1, e as
verdadeiras estão no §5.

| R | linha | frase | verdade hoje (fonte) | destino |
|---|---|---|---|---|
| R01 | 3 | "Sistema interno de controle de ativos de TI da WAP" | O sistema é multiempresa: `empresas` (mig 0152), cargo por empresa (mig 0185:39), porta por empresa (mig 0212), empresa da sessão (mig 0238:26). O nome do produto é "Estoque TI" + a sigla da empresa (`src/lib/identidade/sistema.ts:23,74`). Quantas empresas há em produção não foi medido (sem banco). | **→ CORRIGIR_NO_LUGAR** |
| R02 | 3 | "(5 filiais)" | Não medido: a contagem exige ler o catálogo (`filiais` por empresa), e esta frente não toca banco. As fontes que dizem 5 são datadas ou sem data: README.md:7 ("go-live de 15/07/2026"), README.md:88 ("15/07/2026"), ARQ:31 ("5 filiais oficiais", sem data). | **→ PENDENCIA** — pergunta abaixo (§6) |
| R03 | 5 | "Status das fases: `README.md` e `CHANGELOG.md`." | O status do README está parado: README.md:84 diz "Versão no ar: `1.57.0`" e :86 "Entregue da **F0 à F47**". A versão no ar é `1.82.0` (`package.json:3`; `VERSOES[0]` em `src/lib/versoes/registry.ts:26`), em 124 entradas (`grep -c "versao: '"`). | **→ CORRIGIR_NO_LUGAR** (o status do README, ou tirá-lo do ponteiro) |
| R04 | 9 e 13 | "`docs/ESPECIFICACAO.md` — **o quê**" · "resolve pela hierarquia acima (a spec manda)" | Hoje a própria spec entrega a camada de empresa ao `PLANO-MULTIEMPRESA.md` "até a spec ser emendada na F71" (ESPEC:7), e a raiz não diz a exceção. Com a emenda da Frente F (ordem F71, `docs/prompts/F71-…md:421-431`), a frase volta a ser verdade sem mudar. | **→ CONTINUA_VERDADE** (só se a emenda entrar; senão, corrigir no lugar) |
| R05 | 10 | "`docs/PLANEJAMENTO.md` — **como**: stack (§2), dados (§3), fases (§4), definição de pronto (§6)." | §2/§3/§6 existem (PLAN:17, :73, :134). O §4 (PLAN:87-123) tem só F0–F5 de julho ("v1.0 · 09/07/2026", PLAN:3); as fases F62+ estão nas fichas do `PLANO-MULTIEMPRESA.md` (ex.: :2427). | **→ CORRIGIR_NO_LUGAR** |
| R06 | 66 | "porquê/migration-a-migration: [`ADR-002`] §13–14" | O modelo de hoje está em ADR §13 a §26 (:203 a :1256): cargo por empresa §15/§17, Storage §18, fim do default §19, porta §20-21, identidade §22, plataforma §23, sessão §24, marca §25, governança §26. | **→ CORRIGIR_NO_LUGAR** |
| R07 | 66 | "editar/desativar/apagar seguem `e_admin()`" (colaboradores e itens) | `e_admin()` é o piso e só vale pareado: `using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin())))` (mig 0175:47-51; itens: mig 0175:63, :69). A inserção pareia `pode_escrever()` com `empresas_de_escrita()` (mig 0175:44-45). | **→ PONTEIRO** (ARQ §4.2, :123-126, aberta: diz o pareamento) |
| R08 | 66 | "estado completo: [`ARQUITETURA.md`] §4" · "Detalhe completo: `ARQUITETURA.md` §4.4." | O alvo existe, mas o §4 ainda tem frases revogadas: :80 e :85 (quatro cargos); :145 e :149 (conceder/revogar dev, contra mig 0228); :170 e :175 ("doze" checagens; hoje 13 no núcleo, mig 0229:42, mais a 14ª, mig 0246:16); :177-180 (guardas pela legada, contra mig 0229:32,81); :190 ("cargo dev DAQUELA empresa"; só a plataforma passa, mig 0190:74 + mig 0230:193); :226-242 (§4.5 inteira, N13-N15). §4.2 e §4.6 estão em dia. Ponteiro sem a correção aponta para texto velho. | **→ CORRIGIR_NO_LUGAR** (no ARQ §4, mantendo o ponteiro) |
| R09 | 73 | O mapa de `src/app` (só `(app)`, `login`, `auth`, `relatorios/acesso`) | `src/app` tem `(app)/ api/ auth/ login/ r/` (ls). `api/` não está no mapa: `src/app/api/saude/route.ts` (o `/api/saude` do pós-deploy). `r/` é N17. | **→ CORRIGIR_NO_LUGAR** |
| R10 | 83 | "supabase/   migrations/ (verdade do banco) · migrations.lock.json (trava) · tests/ · ci/" | Falta `supabase/rollback/` (19 arquivos, `ls \| wc -l`), os rollbacks de fase descritos em `supabase/CLAUDE.md:48` ("`supabase/rollback/` guarda os rollbacks de fase"). | **→ CORRIGIR_NO_LUGAR** |
| R11 | 93 | "Branch por fase é **opcional** — commit direto na `main` é permitido." | A ata de 05/09/2026 diz "da próxima fase em diante, toda fase é PR" (`docs/DECISOES.md:8569`) e "da F46 em diante o caminho normal é PR…; o push direto continua passando, com aviso" (:8645). A proteção lida em 09/12/2026 (`gh api …/branches/main/protection`): PR exigido, checks `verificar` e `banco-sem-docker` com `strict: true`, `enforce_admins: false`. | **→ PENDENCIA** — pergunta abaixo (§6) |

---

#### §3.3 Achados medidos fora das notas e fora da raiz (para o censo dos documentos)

Não entram nas contagens das Tabelas 1 e 2. As frases da família de uma nota foram somadas ao "onde aparece" da linha N
correspondente (ex.: `itens/CLAUDE.md:24-26` em N15, PLAN:137 em N14, ESPEC:104 em N03, ESPEC:95 em N24, ARQ:85 em N23).

| X | onde | frase | verdade hoje (fonte) |
|---|---|---|---|
| X01 | ESPEC:5 | "**nenhum código gerado ainda**" | `package.json:3` = `1.82.0`; 124 versões em `registry.ts`. |
| X02 | ESPEC:64 · :463 | "Todas as senhas dão o **mesmo nível** de acesso (todas as filiais, sem escopo)" · "acesso por senha tem nível único; toda senha vê todos os relatórios de todas as filiais" | A senha é da empresa: `senha_acesso_criar(p_empresa, …)` (mig 0211:30). A sessão fica presa à empresa da senha (FK composta da 0209; `supabase/CLAUDE.md:84`, `isolamento_viewer.sql`). Dentro da empresa, o Consolidado tem todas as filiais dela (mig 0216:378). |
| X03 | ESPEC:101 · ARQ:170, :175 | "**nove checagens de integridade**" · "**doze** checagens" | 13 no núcleo ("as TREZE checagens", mig 0229:42) + a 14ª de diagnóstico, fora do alarme (mig 0246:16; ARQ:345). |
| X04 | ARQ:177-180 | "(guarda `e_dev_na(empresa_legada())` desde a F67…)" · "(guarda `papel_na_empresa(empresa_legada()) is not null` desde a F67…)" | `if not public.e_plataforma()` (mig 0229:32); o resumo aceita a plataforma ou membro ativo de alguma empresa (mig 0229:81). |
| X05 | ARQ:240-242 | "`auth/senha-sessao.ts`, `auth/view-cookie.ts` — … a sessão de visualização" | Os dois foram removidos (`ls src/lib/auth`; `src/lib/auth/CLAUDE.md:98-105`). |
| X06 | ARQ:40 | "`empresas` … Nenhuma tela lê ainda." | `contexto_com_marca` lê sigla, cor, régua e `emite_termo` (mig 0238:26), e o seletor "Empresa" existe (`src/components/layout/CLAUDE.md:29`). |
| X07 | ARQ:41 | "rede do dev em `membros_guarda_dev`" | `membros` não aceita `dev` (CHECK, mig 0230:193); a guarda recusa membership de conta de plataforma (mig 0230:162). |
| X08 | ARQ:190 | "(cargo dev DAQUELA empresa + justificativa de 10+ caracteres)" | `exigir_dev_para_destruir` testa `e_dev_na(p_empresa)` (mig 0190:74), e sem membro `dev` (mig 0230:193) só a plataforma passa. |
| X09 | PLANO:2431, :2437, :2438 (a ficha F71) | "478 linhas e 80 menções a 'filial'" · "`registry.ts` tem 964 linhas" · "`DECISOES.md` (8.565 linhas)" | ESPEC: 486 linhas (`wc -l`), 104 linhas com "filia" (`grep -c -i`), 181 ocorrências de filial/filiais (`grep -o -i`). `registry.ts`: 1.519 linhas. `DECISOES.md`: 15.992 linhas (`grep -c ""`). A ficha é reescrita pela ordem (Frente F, item 6). |

---

#### §3.4 Divergência medida contra a ordem

A ordem F71 (`docs/prompts/F71-…md:432-434`) diz que o §2 e o §4 da `ARQUITETURA.md` "já estão corrigidos". Isso vale para o que a
ficha nomeou ("nível único", "`USING (true)`": só em ARQ:51, como citação). Mas o §2 e o §4 ainda carregam frases revogadas
pela F67–F70C. No §2: ARQ:31, :34, :40, :41. No §4: :80, :85, :145, :149, :170, :175, :177-180, :190 e o §4.5 inteiro, :226-242.
A Tabela 1 (N01, N05, N13-N15, N22) e o §3 (X03-X08) detalham cada uma. **Para o raiz apontar para o ARQ §4 (decisão 09/12-7),
o ARQ §4.1, §4.3, §4.4 e §4.5 precisam ser corrigidos antes.** O §4.2 e o §4.6 estão em dia.

---

#### §3.5 Raiz: lidas e verdadeiras (com fonte)

- L1 "Estoque TI WAP": é o nome completo do sistema para a WAP (`src/lib/identidade/sistema.ts:42`).
- L3 "Detalhe do modelo: `docs/ARQUITETURA.md` §1": ARQ:5.
- L11: `supabase/migrations.lock.json` existe; `db:lock` = `tsx scripts/db/gravar-lock.ts` (`package.json`).
- L15: `docs/README.md` é o índice.
- L32, o resto da regra 2: `admin/importar` existe (`src/app/(app)/admin/importar`); o catálogo de tipos é `tipos_item` (mig 0114).
  "Linha das planilhas da WAP" segue verdade enquanto a WAP for a única empresa com carga real. Não medido: vira incompleta com
  a 2ª empresa.
- L45: `src/lib/versoes/registry.test.ts` e `cobertura-changelog.test.ts` existem.
- L49-54, as versões: next 16.3.5, react 19.3.0, tailwindcss ^4, recharts ^3.9.2 (`package.json`). Playwright só em
  `scripts/design/*.mjs`; faker só em `scripts/` (0 em `src`). Ressalva: "ESLint + Prettier" lista o Prettier como
  permitido, mas ele não é dependência e o repositório não tem config dele (`package.json`; `docs/DECISOES.md:7195`).
- L62, as regras de componente: são as de `src/lib/itens/CLAUDE.md`; a irmã da montagem é N20.
- L65, patrimônio + service tag: ESPEC §5.
- L66, as partes verdadeiras:
  - "outra porta, não o cargo consulta": ONBOARDING:95.
  - "Revogar a senha vale no request seguinte": `sa.ativa` conferida a cada pedido (mig 0216:192-196).
  - "Cargo nunca vem de `raw_user_meta_data`" e "as guardas … dão a mensagem": `src/lib/auth/CLAUDE.md`.
  - "Cargo/status/vínculos por RPC com a sessão de quem clicou": mig 0189, mig 0220, mig 0245.
  - "toda ação administrativa vai para `eventos_admin`": a trilha `dominio_acrescentado` (mig 0244:102).
  - "Zona destrutiva (`/dev/destrutivo`, só dev": "dev" = o cargo de navegação, que só a plataforma tem (`src/lib/auth/CLAUDE.md:76-79`; mig 0190:74; mig 0230:193).
  - "Console de SQL proibido": ARQ:183-184.
  - "Acervo imutável por trigger": mig 0081; ARQ:200-206.
  - "`admin/senhas`": `src/app/(app)/admin/senhas` existe.
- L80-84, os topos de `src/lib`: são 26 diretórios (`ls -d src/lib/*/`), todos no mapa. Os 7 modelos `.docx` estão em
  `src/templates/termos`.
- L86, `database.ts` GERADO: ressalva, o arquivo tem "hand-fixes deliberados de nulabilidade" (`.github/workflows/ci.yml:307`).
- L84, `scripts/`: o mapa omite `colaboradores/ comprimento/ f69/ f69b/ formas/ manutencao/`. A raiz declara que o mapa "não é
  inventário" (L68).
- L87: ARQ §10 existe (:315).
- L97-103, os comandos: os scripts existem em `package.json`. `db:types:diff` e `db:test:mutations` rodam sem `if:` no CI
  (`ci.yml:314`, `:396`; o porquê em :386-391).
- L105: `mockups/dashboard-relatorio.html` existe.
- L33, "Supabase Free + Vercel (conta Pro…)": não medido daqui (cobrança fora do repositório). A PLAN:62 conferiu em 09/07/2026.

---

#### §3.6 Contagens (medidas neste arquivo por grep) e as pendências

Medidas depois de gravar, por `grep '^| N[0-9][0-9] |'` e `grep '^| R[0-9][0-9] |'`, contando o `**→ X**` de cada linha (cada
linha tem exatamente uma seta: 48 linhas, 48 setas).

| destino | Tabela 1 (notas) | Tabela 2 (raiz, fora das notas) | total |
|---|---|---|---|
| CORRIGIR_NO_LUGAR | 22 | 7 | 29 |
| PONTEIRO | 7 | 1 | 8 |
| CITACAO_HISTORICA | 4 | 0 | 4 |
| CONTINUA_VERDADE | 3 | 1 | 4 |
| PENDENCIA | 1 | 2 | 3 |
| **linhas** | **37** | **11** | **48** |

Fora das contagens: 9 achados X (§3), mais a divergência do §4.

PENDENCIA — as perguntas:
1. **N10** — A ajuda explica já a recusa "Este arquivo é de outra empresa ou não existe mais." (`erros-do-banco.ts:347`; a versão
   `registry.ts:147` já a cita), ou só quando existir a segunda empresa (F73)? As decisões 09/12-5 a 09/12-7 não cobrem o item.
2. **R02** — Quantas filiais tem hoje cada empresa em produção, contadas no catálogo? A linha 3 da raiz diz "5 filiais", a
   ordem manda medir (`docs/prompts/F71-…md:437-438`), e esta frente não toca banco.
3. **R11** — A regra de Git da raiz ("commit direto na `main` é permitido") continua como está? Ou passa a dizer o que vale
   desde a F46: PR com `verificar` e `banco-sem-docker` exigidos, e push direto só pelo bypass de administrador, com aviso
   (`docs/DECISOES.md:8569`, `:8645`; a proteção lida em 09/12/2026)? A regra é de permissão do dono do produto: o executor não
   a muda sozinho.

#### §3.7 As três pendências do censo, resolvidas por medição (09/12/2026)

| N | Pergunta | Medição | Destino |
|---|---|---|---|
| R02 | quantas filiais tem cada empresa? | os dois bancos: 1 empresa, **6** filiais, as 6 ativas (`f71-evidencias/antes/antes-09-12.txt`, instrumento (1)) | **→ CORRIGIR_NO_LUGAR**: a linha 1 do `CLAUDE.md` deixa de contar filiais (é dado do banco); "5 filiais" entra nas frases revogadas da trava (decisão 11) |
| R11 | a regra de Git ("commit direto na `main` é permitido") muda? | a proteção da `main` exige PR com `verificar` e `banco-sem-docker` (`strict`), `enforce_admins: false` — o push direto passa só pelo bypass de administrador, com aviso (ata de 05/09/2026, `DECISOES.md:8569`, `:8645`) | **→ CORRIGIR_NO_LUGAR, sem mudar o sentido**: a permissão do Johnny fica; a frase ganha o fato medido ("o caminho normal desde a F46 é PR com os dois checks") |
| N10 | a ajuda explica já "Este arquivo é de outra empresa ou não existe mais."? | a recusa só aparece com uma segunda empresa (`PLANO:2454`); as decisões 09/12-5 a 09/12-7 não a cobrem e a ordem proíbe reescrever a ajuda além do censo | **→ PONTEIRO** para a nota F73 da ficha (a ajuda a explica quando a primeira empresa nova entrar) |

Com isso, nenhuma linha das tabelas 1 e 2 fica com destino "pendência": 48 linhas, 48 destinos (29 + 2 corrigir no lugar, 8 + 1 ponteiro, 4 citação histórica, 4 continua verdade).


## §4 Os censos

### §4.1 A spec, por seção (`A-censo/spec-1-6.md` e `A-censo/spec-7-13.md`)

O que continua verdade, o que ficou errado com a virada e o que é contexto de origem — o placar contado, não estimado, está
nos dois arquivos. Resumo:

- **§1 Contexto** — contexto de ORIGEM (as planilhas, as filiais e os e-mails da WAP em julho/2026). Fica, marcado como
  histórico; o que dizia "o sistema é da WAP" passa a dizer que a WAP foi a primeira empresa.
- **§2 Objetivos** — continuam (a movimentação como fonte da verdade, os relatórios); o "das 5 filiais" é o universo de então.
- **§3 Usuários e perfis** — ERRADO no modelo inteiro: o "nível único" (já revogado na `:71`), os quatro cargos com `dev` de
  empresa, o "lê tudo", o visualizador por `scrypt` e cookie em `/relatorios/**`, a lista fixa de domínios. Reescrito para o
  modelo de hoje (a camada de empresa, decisão 5).
- **§4 A máquina de estados** e **§5 os vocabulários** — continuam (o `trigger` e os enums não mudaram com a virada); o
  `empresa_id` em toda tabela de negócio é a emenda.
- **§6 As telas** — continuam no essencial; faltam o campo Empresa, a moldura com a marca, as abas de Administração ›
  Usuários e a porta `/r/<slug>`.
- **§7 Relatórios** (6 ERRADO, 2 HISTÓRICO), **§7.1 snapshot** (4/1), **§8 regras** (1/4), **§8.1 termos** (3/0),
  **§9 stack** (7/1), **§10 carga** (1/2), **§10.2 import por filial** (5/11), **§11 fases** (3/a seção inteira é
  histórico), **§12 riscos** (1/3), **§13 perguntas** (2/5), **glossário** (3+1/2): 36 ERRADO e 41 HISTÓRICO no §7–§13.
- **§13, pergunta a pergunta**: P1 respondida (ata 15/07); P2 respondida e superada (a senha vale por empresa); P3 respondida,
  falta a emenda por empresa; P4 respondida (o número do chamado); P5 parcial (o PDF assinado sem upload); P6 respondida (os
  itens por quantidade); P7 aberta. As abertas vão para o §10 do plano (decisão 5).

### §4.2 A `PLANEJAMENTO.md` (`A-censo/planejamento-arquitetura.md`, parte A)

13 frases ou blocos errados ou envelhecidos: 9 falsos na letra (o Next "16.2.x", "Postgres 15+", "Prettier", o Playwright "na
F5", "o sistema não tem importação" em 4 lugares, "@wap.ind.br só" e "entra como operador", o cookie de 60 s da senha, o cookie
de visualização na definição de pronto, `docs/prompts/F0…F5`) e 4 envelhecidos (o cabeçalho v1.0, "nenhuma linha de código
antes deste plano", a definição de pronto sem teste/`db:lock`/ata/versão, o checklist F0 com 5 de 7 abertos). Vivo: §2.1 (a
análise dos gráficos), "O que fica de fora", os custos como decisão, o §9 no essencial.

### §4.3 A `ARQUITETURA.md` (idem, parte B)

O §4 foi reescrito em 22/09 e recebeu as emendas F67–F70C; o §2 NÃO (fato 7, desvio c). 10 frases falsas na letra + 2 nits:
"5 filiais oficiais" (L31); `senhas_acesso` "hash scrypt" (L34); `empresas` "nenhuma tela lê ainda" (L39); `membros` "hoje só
a WAP" (L89); "doze checagens" (L170, L175 — são 13 + a 14ª de diagnóstico); o visualizador do §4.5 (L226–242: `scrypt`
nativo, cookie em `/relatorios/**`, o client administrativo de `resolverAcessoRelatorio`, `senha-sessao.ts`/`view-cookie.ts`);
L304 (as rotas de relatório aceitam o cookie de visualização — não aceitam); L308 (`0001`→`0145`); nits: L82-83 (os três
domínios como universo) e o título "Estoque TI WAP". O §10 tem 55 linhas e 2 caminhos mortos (L356 `queries/relatorios/
estoque.ts`, L369 `view-cookie.ts`); faltam as duas linhas pedidas (versões; ajuda sobre a empresa).

### §4.4 A ajuda (`A-censo/ajuda-texto.md` e `A-censo/ajuda-fatos.md`)

- **`DOMINIOS_TEXTO`**: 6 arquivos de conteúdo, 12 interpolações em 10 frases; 3 testes da ajuda (9 referências); fora da
  ajuda, 4 testes e 1 teste de regra tocam os exports de `dominios-email.ts`. Cada frase ganha o texto novo: "os finais de
  e-mail aceitos pela sua empresa (a aba **Domínios**, em Administração › Usuários)".
- **"WAP" como nome da empresa**: as 11 frases da tabela 2a ("posse da WAP", "aqui na WAP", "controle de estoque da TI da
  WAP"…) ganham a frase neutra ("da empresa", "da sua empresa"); onde a frase cita um rótulo de tela, manda o rótulo de hoje
  lido no componente (o cartão "posse {sigla}" de `kpi-tiles.tsx` mostra a sigla da empresa, então a ajuda não escreve sigla
  nenhuma). O rótulo errado de `acesso-e-sessoes:146` vira o rótulo real (d).
- **Ficam**: os exemplos de patrimônio (`WAP0001234`, `NB-WAP0001234`, "wap 1234") e os nomes de filial dos exemplos (Matriz
  3×, Linhares 2×, Afonso Pena 2×).
- **As asserções que caem** (tabela 4 do censo): 5 da ajuda, uma delas já errada hoje (`comecar.test.ts:386`), cada uma
  trocada por uma mais forte (decisão 12; a regra "Testes só crescem" de `gestao.test.ts:41-42`).
- **A prosa nova** sai dos fatos medidos em `ajuda-fatos.md`: o botão "Tirar da empresa" (quem vê, o diálogo, o que acontece,
  como volta, a diferença para Desativar/Reativar, as mensagens, a Auditoria) e a aba "Domínios" (quem vê, quem muda — só o
  suporte do sistema —, o que muda no convite).

### §4.5 As versões (`A-censo/versoes.md`)

124 entradas: **103** antes de 22/09/2026, **3** no dia (1.67.0, 1.66.7, 1.66.6), **18** depois (1.69.0 a 1.82.0); a mais
antiga, 0.1.0 de 10/07/2026. Os nomes de cliente: "WAP" 20× (15 linhas, 12 entradas, de 0.2.0 a 1.82.0) e `wap.ind` 1×
(1.12.1); filiais "Matriz" 1× (1.7.0) e "Linhares" 2× (1.49.0); "Stefanini" 1× (título da 1.12.1); "São José dos Pinhais" 1×
(1.30.0, o foro do termo da WAP); "Fresnomaq" 0. Marcas que não são cliente (HP, Excel, Pulsus) ficam fora da lista.
Consequência para a regra 09/12-5: com a data crua (22/09) a WAP perderia **103** entradas — por isso a regra da origem.

### §4.6 As frases revogadas nos documentos vivos (`A-censo/revogadas-*.md`)

Busca normalizada (caixa, acento, crase), 13 famílias de frase, cada ocorrência classificada DESCRIÇÃO (afirma o sistema de
hoje com a frase revogada) × CITAÇÃO (história datada, negação, "saiu na F…") × AMBÍGUA:

| Documento(s) | DESCRIÇÃO | CITAÇÃO | AMBÍGUA |
|---|---|---|---|
| `CLAUDE.md` da raiz + 15 aninhados | 8 (7 na raiz, 1 em `src/lib/itens/CLAUDE.md:24`) | 14 | 0 |
| `ESPECIFICACAO.md` + `PLANEJAMENTO.md` | 18 + 0 | 4 + 0 | 1 + 1 |
| `ARQUITETURA.md`, `ONBOARDING.md`, `README`s | 15 | 16 | 4 |
| `MATRIZ-REGRAS.md` | 15 | 28 | 4 (+7 falsos positivos) |
| `RUNBOOK-BANCO.md` | 5 | 20 | 3 |
| `ADR-001`, `ADR-002`, `ADR-003`, `DIVIDA-TECNICA.md`, `BACKLOG-UX.md` | 45 | 33 | 2 |

O que decide o desenho da trava (decisão 11): a CITAÇÃO é a maioria nos documentos que carregam emendas datadas (MATRIZ,
RUNBOOK, ADR-002); a DESCRIÇÃO se concentra na spec, no `CLAUDE.md`, na `ARQUITETURA.md` e no corpo dos ADRs. Os ADRs e os
registros datados (`DIVIDA-TECNICA.md`, `BACKLOG-UX.md`) são contexto da data por natureza (decisão 8).

## §5 As dezesseis decisões

### Decisão 1 — a função da data de entrada

- **Nome e assinatura:** `public.versoes_visiveis_desde(p_empresa uuid) returns date` — `plpgsql`, `stable`, `security
  definer`, `set search_path = ''`. EXECUTE só para `authenticated` (`revoke all … from public, anon, authenticated,
  service_role; grant execute … to authenticated`, o molde da `0244`). O retorno: **nulo = "todas as versões"**; uma data = "as
  versões publicadas a partir deste dia".
- **A guarda, antes de qualquer leitura:** `if public.papel_na_empresa(p_empresa) is null then raise exception … using
  errcode = '42501'`. A proposta da ordem (`empresas_do_membro()`) foi trocada pela medição (desvio f): a asserção 4 de
  `definer_sem_tenant.sql` só aceita as cinco primitivas por empresa, e afrouxá-la é proibido. `papel_na_empresa` tem o ramo da
  plataforma desde a `0185` ("dev" em toda empresa que existe), conta só a membership ATIVA com a conta não arquivada (o
  desativado e o tirado recebem 42501 — e nem passam do layout), e lê `membros` direto, **não o piso** (`papel_atual`): a F72
  não a toca. `p_empresa` nulo ou de empresa inexistente → 42501, para todo mundo.
- **A regra da origem (regra, não acaso):** a empresa de menor `(created_at, id)` — a MESMA ordem de `contexto_com_marca`
  (0238, "a primeira") — é a origem e recebe **nulo**, porque a história do sistema até a virada é dela (a WAP foi criada pela
  `0152` em 22/09/2026 e usa o sistema desde 09/07). Toda outra empresa recebe `(created_at at time zone
  'America/Sao_Paulo')::date` — o dia civil de Brasília, o mesmo fuso das datas do registry.
- **Os casos-limite:** um empate na `created_at` é desempatado pelo `id` (determinístico, a mesma regra do contexto); a origem
  deixando de existir não tem caminho hoje (`empresas` é deny-all, sem ferramenta que apague empresa, e 20 tabelas a
  referenciam) — se um dia acontecer, a próxima mais antiga vira origem e passa a ver tudo, e isso está escrito aqui como
  aceito.
- **Por que nenhum nome, slug ou `empresa_legada()` no corpo:** a catraca da F69B (`k_chamam_empresa_legada` vazia e
  `k_literal_da_wap` com só duas funções, `definer_sem_tenant.sql` 4c) reprova; e uma regra por nome quebraria com uma empresa
  renomeada. A regra derivada cobre o que foi medido nos dois bancos (uma empresa, a origem); a coluna nova não é necessária.

### Decisão 2 — o filtro e a página

- **A função pura**, `src/lib/versoes/visiveis.ts`: `versoesVisiveis(entradas, desde: string | null, ePlataforma: boolean)`.
  Plataforma → todas; `desde` nulo → todas; senão, as de `data >= desde`. A comparação é **como texto `AAAA-MM-DD`**: o
  registry guarda a data assim (124/124 — e o teste novo trava o formato) e a RPC entrega a `date` do Postgres assim (forma Zod
  com a regex); texto ISO com zeros à esquerda compara na ordem do calendário, sem `new Date()` — que leria meia-noite UTC e
  deslocaria o dia em -03 (o defeito clássico do fuso). Inclusiva: a versão do dia em que a empresa entrou aparece.
- **Onde a página sabe**: `getOperador()` — o cargo `dev` é só a plataforma desde a `0228` (`eDev(papel)`); a plataforma não
  chama a função. O membro chama com a empresa ESCOLHIDA (`escolhidaDaSessao()`, já memoizada). A leitura mora em
  `src/lib/queries/versoes.ts`, pela porta única de RPC (`chamarRpc`), com o descritor `LEITURA_VERSOES_VISIVEIS_DESDE`
  (`retorno: 'valor'`, matriz `empresa-legada`, forma `z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()`), memoizada por
  request (`cache()`). A RPC devolve escalar anulável: entra em `ESCALARES_ANULAVEIS` com motivo e evidência do corpo.
- **Falha fecha:** erro ou forma recusada → a página lança e o `error.tsx` de `(app)` mostra o painel de erro. Nunca "tudo"
  (mostraria a uma empresa nova o histórico da origem) nem "nada" calado.
- **O custo:** uma RPC `stable` por render de `/versoes`, só para quem não é a plataforma; nenhuma leitura nova no layout. Dentro
  da régua do §2.

### Decisão 3 — o estado vazio

O molde da casa, `EstadoVazio` (`src/components/layout/estado-vazio.tsx`, variante `card`, ícone `aria-hidden`), com:
- título: **"Ainda não há versão nova desde que esta empresa começou a usar o sistema"**;
- descrição: **"O sistema está na v{atual}. As próximas mudanças aparecem aqui assim que forem publicadas."**

Quando a lista é filtrada (membro de empresa que não é a origem), o parágrafo do topo ganha uma frase: **"A lista começa em
{dd/MM/yyyy}, quando esta empresa começou a usar o sistema."** O badge do rodapé continua mostrando a versão no ar para todos.

### Decisão 4 — a linguagem neutra das entradas novas

- **A lista proibida, do censo (§4.5), não de memória:** a sigla e o nome da empresa de hoje pelo `PADRAO_SIGLA` de
  `sem-sigla.test.ts` como está (`/\bWAP\b|WAP\d|WAP-|wap\.ind/` — ele casa `WAP0001234`: uma entrada lida por toda empresa não
  carrega a sigla de outra nem em exemplo; desvio i); as filiais citadas nas entradas antigas, **Matriz** e **Linhares**;
  **Stefanini** e **Fresnomaq** (os nomes de cliente do domínio e do termo); **São José dos Pinhais** (o foro do termo da
  WAP). Os nomes por palavra inteira, sem caixa e sem acento.
- **Só acima da `1.82.0`** (comparação semver): o histórico até a `1.82.0` fica como está (a ordem proíbe reescrever entrada
  antiga). A trava mora em `src/lib/versoes/registry.test.ts`. O `ISENTOS` do registry em `sem-sigla.test.ts` fica, com o
  comentário reescrito: "o histórico até a 1.82.0; da 1.83.0 em diante, a trava neutra de `registry.test.ts`".

### Decisão 5 — a forma da emenda da spec

**Reescrita das seções afetadas com o histórico marcado, mais uma seção nova da empresa.** A spec vira **"v2.0 · 09/12/2026"**:
- um bloco **"Como ler"** no topo: o texto corrido descreve o sistema de hoje; todo trecho de origem vem num bloco que começa
  com `> **Histórico`, com a data — nunca descreve o sistema de hoje;
- o cabeçalho de escopo da F59 e o "nenhum código gerado ainda" saem (o status diz: em produção, a versão no ar está em
  `/versoes`);
- **§1 Contexto** fica como contexto de origem (histórico marcado), com uma frase viva: a WAP foi a primeira empresa;
- **§3** é reescrito: **a camada de empresa** com o vocabulário final (empresa: nome, sigla, cor na moldura, régua do
  patrimônio, emissão de termo; filial dentro da empresa — "filial" para todas, 08/12-2; o vínculo por empresa: ativo,
  desativado, tirado; os cargos por empresa `admin ⊃ operador ⊃ consulta`, o operador pelas filiais vinculadas; a plataforma, o
  suporte do sistema; a empresa da sessão; os domínios de login por empresa; a porta pública por empresa; a identidade do ativo;
  o Storage e o termo por empresa; o Consolidado sem mistura; as versões por empresa) e **o que ainda não existe** (a segunda
  empresa real; criar empresa só por migration, sem tela; as telas sem sessão com a marca da WAP até a F73; a retenção);
- as demais seções recebem a emenda no lugar (o que mudou com a empresa) e o histórico marcado; **§11 Fases** vira um bloco
  histórico inteiro, com ponteiro para o `PLANO-MULTIEMPRESA.md` e `prompts/README.md`; **§13 Perguntas** marca as respondidas
  com a ata e aponta as abertas para o §10 do plano; o glossário ganha empresa, filial, vínculo, plataforma, empresa da sessão.
- Cada afirmação nova tem fonte (migration, arquivo, `ADR-002`) no censo `A-censo/` ou nesta seção.

### Decisão 6 — a `PLANEJAMENTO.md`

Continua **nº 2 da autoridade**, mas só pelo que ainda manda: a **stack** (§2, reescrita contra o `package.json` e o `CLAUDE.md`
— a lista fechada continua no `CLAUDE.md`; aqui, o porquê e a análise dos gráficos do §2.1), **o que fica de fora**, **os
custos** como decisão e a **definição de pronto** (§6, reescrita contra as regras 7 e 8 e os checks obrigatórios do CI). Vira
histórico marcado: o cabeçalho v1.0 e a frase "nenhuma linha de código antes deste plano", os princípios de julho que só
descreviam o caminho até o go-live, a estratégia de dados (o go-live passou; a regra viva é a regra 2 do `CLAUDE.md`), as
fases e a ordem das telas de julho, os riscos e o checklist F0. A versão do documento sobe para **v2.0 · 09/12/2026**. Como a
autoridade não muda, o `CLAUDE.md` e o `docs/README.md` só ganham a frase "a nº 2 vale pelo que está vivo nela".

### Decisão 7 — a `ARQUITETURA.md`

Além do §2 e do §4 (desvio c): o §2 corrigido (filiais por empresa, `senhas_acesso` em bcrypt no banco, `empresas` lida pelo
contexto da sessão, `membros` com as empresas); o §4.5 reescrito para a porta pública (`/r/<slug>`, bcrypt dentro do banco,
duas funções de `anon`, o cookie `wap_porta`; sem client administrativo); a L304 corrigida; "doze" → as 13 + a 14ª de
diagnóstico; o intervalo de migrations sem número fixo; os caminhos mortos trocados pelos vivos; o título sem a sigla. O §10
ganha:
- **quero mudar quem vê as versões** → `src/lib/versoes/visiveis.ts` (o filtro) · `src/lib/queries/versoes.ts` + a função
  `versoes_visiveis_desde` (`0248`; a regra da origem) · `src/app/(app)/versoes/page.tsx` (a página e o estado vazio) · a
  emenda F71 da `MATRIZ-REGRAS.md`;
- **quero escrever na ajuda sobre a empresa** → `src/lib/ajuda/conteudo/*.ts`, sem nome de empresa (a regra contada de
  `sem-sigla.test.ts`); o rótulo citado é o que o componente mostra; domínios de login → "a aba Domínios", nunca a lista.

### Decisão 8 — o `docs/README.md`

- **As categorias**: **Vivos** (dizem a verdade de hoje; a trava varre o arquivo inteiro) · **Decisões de arquitetura** (os
  ADRs: vivos no **cabeçalho de status**, até o primeiro `## `; o corpo é o contexto da data, por natureza, e muda por emenda
  ou por ADR novo — a trava varre só o cabeçalho) · **Planos** (o `PLANO-MULTIEMPRESA.md`, cuja ficha da fase seguinte é a
  fonte do escopo, e os planos de área: razão de desenho, não descrição) · **Registros datados** (`DECISOES.md`, append-only;
  `DIVIDA-TECNICA.md` e `BACKLOG-UX.md`, cujas seções têm data e descrevem o sistema da data — o próprio `BACKLOG-UX.md` o
  diz) · **Catálogo** (os requisitos de antes da decisão multiempresa) · **Exploração** · **Histórico** (o índice das fases).
- **Mudam de categoria**: `DIVIDA-TECNICA.md` e `BACKLOG-UX.md` saem de "vivos" para "registros datados" (medido: cada seção
  tem data e narra o estado da data); `DECISOES.md` idem; o `PLANO-MULTIEMPRESA.md` sai de "vivos" para "planos"; os ADRs
  ganham a sua categoria. Os três do "Catálogo" ficam lá, marcados **superados pelo plano** (decisão 1 do plano). Os dois do
  SharePoint (`PLANO-ESPELHO-SHAREPOINT.md`, `ROTEIRO-ESPELHO-ENTRA.md`) não tratam de multiempresa (fato 8): ficam em
  "Exploração", com a frase medida no cabeçalho deles.
- **O "Histórico" como índice**: uma linha por fase (ou por pasta de evidência), com o relatório, o PLAN, a ordem e a pasta.
- **Nenhuma informação perdida**: todo arquivo e todo link citados nos dois parágrafos de hoje aparecem no índice novo —
  conferido por script (o conjunto de links antes ⊆ o conjunto depois), saída em `f71-evidencias/F-docs/`.
- **As seções "Antes de…"** da F61 à F70C ganham a F71.

### Decisão 9 — o índice de `DECISOES.md`

`docs/DECISOES-INDICE.md`, **gerado** por `scripts/docs/indice-decisoes.mjs`: uma linha por cabeçalho `## ` da ata (fora de
bloco de código), agrupada pela fase do cabeçalho (`AAAA-MM-DD · <fase> · título`; os de forma antiga num grupo "sem fase"), na
ordem do arquivo, com a âncora do GitHub (minúsculas, sem pontuação, espaço → hífen, repetidas com `-1`, `-2`…). O teste
`scripts/docs/indice-decisoes.test.ts` regera em memória e reprova se o arquivo não for idêntico. `DECISOES.md` continua
append-only, e as 143 citações dele no código não mudam. **Por que não no topo da ata**: regerar o topo reescreveria linhas
de um arquivo append-only (o `git diff` deixaria de mostrar só o acréscimo — critério 10) e deslocaria toda citação por
número de linha (`DECISOES.md:457`).

### Decisão 10 — o `CLAUDE.md` da raiz e a trava do mapa

- **O teto de bytes**: 14.298 hoje; depois da reescrita, o número **medido** (deve cair) vira a constante da trava. Subir o
  teto exige ata em `DECISOES.md` com o porquê (o arquivo entra em toda sessão: cada byte é token de toda conversa).
- **O "Modelo de acesso", frase a frase (o que fica):** (1) o cargo é POR EMPRESA, `admin ⊃ operador ⊃ consulta`; o membro lê
  a SUA empresa; o operador escreve só nas filiais vinculadas; consulta não escreve; desativado ou tirado não lê nem escreve
  (vale no request seguinte); as exceções `colaboradores` e `itens`; (2) a plataforma (o suporte do sistema) alcança todas as
  empresas, fora de `membros`, e só ela faz o que é de conta e de destruição; ninguém age sobre o próprio acesso; (3) quem
  decide é o Postgres (as guardas de action dão a mensagem; cargo nunca de `raw_user_meta_data`; gestão por RPC com a sessão
  de quem clicou; trilha em `eventos_admin`); (4) duas portas: o login (domínios por empresa) e a porta pública por empresa;
  (5) o destrutivo: ferramentas nomeadas, SQL fixo, backup e trilha; console de SQL proibido. **O que sai, com ponteiro:** o
  detalhe de cada função (`ADR-002` §13–§26), o mapa de onde mora cada regra (`ARQUITETURA.md` §4), a porta pública
  (`ADR-002` §20–§21, `src/lib/auth/CLAUDE.md`).
- **A trava** (`scripts/docs/claude-md-mapa.test.ts`): a lista de aninhados = o conjunto de `CLAUDE.md` no disco (fora a
  raiz, `node_modules`, `.next` e `.claude/`); todo diretório de topo de `src/lib`, `src/components` e `src/app` aparece no
  mapa; o arquivo cabe no teto. O "PARE e reporte" continua escrito — e agora a trava o dispara no CI antes de qualquer sessão.

### Decisão 11 — a trava `docs-vivos.test.ts`

- **Os vivos** saem do `docs/README.md` (fonte única): as linhas da tabela "Documentos vivos" (o arquivo inteiro) e as da
  tabela "Decisões de arquitetura" (só o cabeçalho até o primeiro `## `); mais o `CLAUDE.md` da raiz e os aninhados (do disco).
- **As frases revogadas**, cada uma com o porquê e a migration que a revogou:

  | Frase (normalizada) | Por que é falsa hoje | Revogada por |
  |---|---|---|
  | "nivel unico" | há cargos desde a F21 | `0061`–`0070` (F21) |
  | "sem papeis" | idem | `0061`–`0070` (F21) |
  | "using (true)" | as policies de escrita filtram cargo (F21) e as de leitura, a empresa (F66) | `0063` (F21), `0175`–`0179` (F66) |
  | "todo logado ativo le tudo", "todo logado le tudo" | o membro lê a SUA empresa | `0175`–`0179` (F66), `0185` (F67) |
  | "dev ⊃ admin" | `dev` não é cargo de empresa: é a navegação da plataforma | `0224`–`0230` (F69B), `0228` |
  | "e_dev()" | a função saiu | `0193` (F67) |
  | "scrypt nativo", "crypto.scrypt" | a senha da porta é bcrypt dentro do banco | `0208`–`0212` (F68) |
  | "nenhum codigo gerado" | o sistema está em produção desde 15/07/2026 | `0001` em diante |
  | "dominios-email.ts" | a lista de login é a da empresa (`empresa_dominios`); o arquivo sai do repositório nesta fase | `0218` (F69), `0244` (F70C), F71 |
  | "5 filiais", "cinco filiais" | a filial é da empresa (o universo não é a WAP) e a WAP tem 6 | `0152` (F62); medição 09/12 |

  De fora, com o motivo: `contexto_da_sessao` e `empresaDaOperacao` (o nome vive legitimamente na cadeia de rollback e nas
  catracas de código: o censo achou 0 descrição de `empresaDaOperacao` e as de `contexto_da_sessao` são corrigidas no lugar);
  `wap_view`/`VIEW_SESSION_SECRET` (pendência viva do Johnny na Vercel, fato 18); "client administrativo" (o termo é legítimo
  para o service role das actions e dos scripts — as frases que o davam ao visualizador são corrigidas no lugar).
- **As citações históricas: um mecanismo só, a exceção CONTADA por arquivo e frase, com motivo** — o molde de `PERMANENTES`:
  o número declarado tem de ser EXATO (uma ocorrência a mais reprova como frase nova; uma a menos, como entrada morta: a
  lista só encolhe). **Por que não um marcador na linha:** o marcador é de graça — pôr `<!-- histórico -->` ao lado de uma
  descrição de hoje custa um token e passa sem revisão, que é justamente o que a ordem proíbe; a tabela contada obriga o
  motivo, aparece no diff do teste e não cresce sem alguém mexer nela.
- **A normalização:** NFD sem diacríticos, minúsculas, sem crase/asterisco, espaços (e quebras de linha) colapsados — a frase
  quebrada em duas linhas casa; a formatação não reprova nem deixa passar.

### Decisão 12 — a ajuda sem o nome da empresa

- **A regra que substitui a isenção** `src/lib/ajuda/` em `sem-sigla.test.ts`: num literal da ajuda (fora de teste), retira-se
  primeiro o **exemplo de patrimônio** (`(?:NB-)?WAP\d{4,}` — o formato, que fica); o que ainda casar o `PADRAO_SIGLA` só passa
  se estiver na lista **contada** `AJUDA_ROTULOS_DA_TELA` (arquivo → nº, com motivo: um rótulo que a tela ainda mostra com a
  sigla). Depois da F71 a lista nasce **vazia** (o censo não achou rótulo de tela com a sigla fixa: o cartão mostra a sigla da
  empresa por prop).
- **As frases neutras**: "da empresa", "da sua empresa", "do sistema", sem prometer rótulo que a tela não tem. O texto dos
  domínios: "os finais de e-mail aceitos pela sua empresa — a lista está na aba **Domínios**, em Administração › Usuários".
- **`acesso-e-sessoes:146`**: a ajuda cita o rótulo que `acesso-form.tsx` mostra hoje; a asserção de `comecar.test.ts:386` lê
  o fonte da tela e exige o rótulo nele (mais forte que a circular de hoje).
- **As asserções trocadas** (cada uma por uma mais forte, declaradas no relatório): as 5 da tabela 4 do censo, mais as novas
  — a prosa de "Tirar da empresa" (o rótulo do botão lido do componente, a diferença para Desativar/Reativar, o convite como
  volta); a prosa da aba "Domínios" (o rótulo da aba lido de `abas-usuarios.tsx`, quem muda); nenhuma página da ajuda com
  `@wap.ind.br`, `@stefanini.com` ou `@latam.stefanini.com`.

### Decisão 13 — o espelho

- `src/lib/auth/dominios-email.ts` **sai do repositório** (sem consumidor depois da ajuda apontar para a aba). `PERMANENTES` de
  `sem-sigla.test.ts`: 3 → **2**.
- `src/lib/auth/espelho-dominios.test.ts` passa a travar a ausência: o arquivo não existe, nada importa
  `@/lib/auth/dominios-email`, e nenhum literal de `src/**` (fora de teste) traz um dos três domínios da WAP — salvo o
  placeholder do login, que já é `PERMANENTES`.
- `src/lib/auth/dominios-email.test.ts` sai com o arquivo que testava (a função `emailDeOperador` deixa de existir; o
  casamento de domínio é UMA função no banco, `email_casa_dominio`, provada em `dominios_login.sql` D3–D4). Declarado no
  relatório.
- `src/lib/validators/dominios-sql.test.ts`: a comparação "as migrations semeiam exatamente o TS" vira "as migrations semeiam
  exatamente os três literais que o D1 de `supabase/tests/dominios_login.sql` confere" (lidos do roteiro), e as asserções do
  gatilho passam a usar a lista do seed lida das migrations. **O que prova depois** que os domínios da WAP no banco são os do
  seed: o D1 do roteiro no CI (o banco construído das migrations) — com os três literais no próprio SQL, onde a sigla é
  configuração e não texto de tela; em produção, a plataforma pode acrescentar domínio pela tela (é o desenho da F70C).
- `src/lib/auth/CLAUDE.md` acompanha.

### Decisão 14 — o injetor

Duas mutações, uma por classe de trava SQL desta fase que nenhum teste de mesa derruba (a mesa testa a função pura; o corpo
SQL só o roteiro alcança): **M1** a função sem a guarda (o roteiro acusa pelo membro de outra empresa e pelo sem membership) e
**M2** a origem recebendo a data (o roteiro acusa pelo membro da origem). Teto **243 → 245**, exato, com o porquê datado em
`mutacoes.test.mts`.

### Decisão 15 — a versão e o texto do registry

`1.83.0`, a primeira entrada sob a regra neutra. Título: **"Versões por empresa e a ajuda de tirar da empresa e dos
domínios"**. As mudanças (linguagem de operador, sem nome de cliente):
- "Em Versões, cada empresa vê o que mudou desde que começou a usar o sistema; quem já usava o sistema antes continua vendo a
  lista inteira."
- "A Ajuda explica o botão "Tirar da empresa", a diferença para "Desativar", e a aba "Domínios" de Administração › Usuários."
- "Nas páginas da Ajuda sobre convite e login, os finais de e-mail aceitos aparecem na aba "Domínios" da sua empresa, em vez de
  uma lista fixa."
- "Os textos da Ajuda falam da sua empresa sem citar o nome de nenhuma empresa; os exemplos de número de patrimônio continuam
  os mesmos."

### Decisão 16 — a prova de "só muda o que a fase põe" para a WAP

| Camada | O que prova | O que não prova |
|---|---|---|
| a função nula com as claims de cada admin vivo da WAP e de cada conta da plataforma (produção, transação com rollback) | o banco dá "todas" à origem para quem a administra e para a plataforma | operador e consulta da WAP — cobertos pela regra (mesmo ramo: `papel_na_empresa` não nulo) e pelo roteiro do CI |
| o filtro puro (mesa) | nulo e plataforma devolvem a lista inteira, a mesma referência de ordem | o que a página faz com ela |
| o smoke com o marcador de julho | a conta do smoke (membro da WAP) vê, no app no ar, uma entrada de julho de 2026 em `/versoes` | as outras 123 entradas uma a uma (o filtro puro e o nulo fecham isso) |
| as fotos antes × depois da ajuda | as páginas que a fase muda mudaram só no texto censado | as ~30 páginas não fotografadas (a varredura de texto da Frente D cobre) |
| o tempo por rota | nenhuma rota logada ficou mais lenta além da régua | o tempo de uma empresa nova (não existe em produção) |
| as 13 checagens e o conferidor | nenhum dado mudou e as leituras de tela aceitam a forma | — |

Nenhuma camada prova a visão de uma segunda empresa REAL (não existe até a F73): essa só é provada na mesa, no CI e na fixture
desfeita do ensaio.

## §6 A migration `0248` e a ordem de rollback

- **`0248_versoes_por_empresa.sql`**, `-- classe: ADITIVA`: a função da decisão 1, o `comment on function`, o `revoke`/`grant`
  e o rodapé `-- ROLLBACK:` (`drop function if exists public.versoes_visiveis_desde(uuid);`). Nenhuma coluna, policy, linha,
  `cascade` ou DDL dinâmica. `npm run db:lock` no mesmo commit.
- **Os catálogos que acompanham** (antes → depois): `catalogo_secdef.sql` (91 → **92** `security definer`; o conjunto `anon`
  continua com 2); `definer_sem_tenant.sql` (`k_escopo_ok` +1, com o comentário F71); `integridade_tenant.sql` (as duas listas
  da L4 que excluem funções); `diff-tipos.test.mts` (funções 132 → **133**); `src/lib/types/database.ts` (só a função nova);
  `rpc.ts` (`ESCALARES_ANULAVEIS` +1). O advisor `authenticated_security_definer_function_executable` vai de 58 a **59** pelo
  desenho, nos dois bancos.
- **O apply**: ENSAIO primeiro (pelo `apply_migration` do MCP, com as provas da Frente G), depois PRODUÇÃO (até 24 h do
  commit). O app novo só vai ao ar depois do apply em produção (expandir e contrair, zero janela: o app velho não chama a
  função, o novo a encontra).
- **O rollback**: `supabase/rollback/F71-desfaz.sql` (o `drop` da função, idempotente). **Com o app novo no ar: o revert do app
  e o deploy ANTES** (o app novo chamaria a função e a página falharia fechada), o arquivo depois. Só com o banco: o arquivo
  direto. Na cadeia: o `F71-desfaz.sql` roda **antes do `F70C-desfaz.sql`** em todos os roteiros de rollback (`f62` … `f70c`),
  e o ensaio próprio é `supabase/tests/f71_rollback.sql` (antes/depois da impressão do catálogo, idempotência, o ciclo de
  reaplicar a `0248`).

## §7 A ordem dos commits

1. Este plano e o "antes" (`docs/PLAN-F71.md`, `docs/f71-evidencias/antes/`, `A-censo/`, `instrumentos.sql`).
2. As réguas e a prévia (`scripts/perf/medir.mjs` com as três rotas; `scripts/design/previa-f71.tsx` e os dublês).
3. As travas vermelhas (Frente B), com a saída real em `f71-evidencias/B-travas/`.
4. A migration `0248` + `db:lock`.
5. O roteiro, os catálogos e o rollback (`F71-desfaz.sql`, `f71_rollback.sql`, a cadeia).
6. A forma, a porta e os tipos (descritor, `rpc.ts`, `database.ts`, `diff-tipos`).
7. As versões (filtro, query, página, ajuda `versoes-do-sistema`).
8. A ajuda, o espelho e a sigla.
9. O injetor.
10. As fotos "depois".
11. O índice de `DECISOES.md` (script + teste + arquivo gerado).
12. Os documentos, um commit cada (spec; PLANEJAMENTO + ARQUITETURA; `CLAUDE.md` + aninhados; `docs/README.md`;
    PLANO-MULTIEMPRESA; MATRIZ; RUNBOOK; índices e ata).
13. A versão (`1.83.0`, CHANGELOG, registry).

## §8 Fora (lembrete)

F72 (o piso, texto de policy) e F73 (o piloto, a segunda empresa real, a marca das telas sem sessão, o cadastro público, a
retenção, a restauração por tenant, o seed com duas empresas). Nada de reescrever a ajuda além do censo, trocar "filial" por
"unidade", tirar `WAP0001234` ou os nomes de filial dos exemplos, reescrever documento datado ou entrada antiga do registry,
mudar o badge, a paleta ou `EntradaVersao`, editar o `AGENTS.md`, mexer nas funções de conjunto, `papel_na_empresa` ou
`e_plataforma`, consertar os dados do #84 ou subir linha de base.
