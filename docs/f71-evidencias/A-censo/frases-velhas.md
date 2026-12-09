# F71 · Frente A — a tabela das frases velhas

Medido em 09/12/2026 sobre a árvore de `f71-documentos-alcancam-o-sistema` (HEAD `af63a3f5`). Só leitura do repositório, nenhum
banco tocado. Conjunto de busca do "onde aparece HOJE" (21 arquivos): `CLAUDE.md` da raiz, os 15 `CLAUDE.md` aninhados
(`scripts/{db,import,termos}`, `src/components/{ativos,layout,relatorios}`, `src/lib/{ajuda,auth,colaboradores,itens,pendencias,relatorios/montagem,termos,versoes}`,
`supabase`), `docs/ESPECIFICACAO.md`, `docs/ARQUITETURA.md`, `docs/PLANEJAMENTO.md`, `docs/ONBOARDING.md` e o `README.md` da raiz.
Quando a frase vive fora desse conjunto (ajuda, registry, MATRIZ), o lugar é dito por extenso.

Abreviações: `ESPEC` = `docs/ESPECIFICACAO.md` · `ARQ` = `docs/ARQUITETURA.md` · `PLAN` = `docs/PLANEJAMENTO.md` · `ADR` =
`docs/ADR-002-papeis-e-permissoes.md` · `PLANO` = `docs/PLANO-MULTIEMPRESA.md` · `mig NNNN:L` = `supabase/migrations/NNNN_*.sql`, linha L.

Destino: `CORRIGIR_NO_LUGAR` · `PONTEIRO` (só quando a seção de destino foi aberta e diz a verdade) · `CITACAO_HISTORICA` ·
`CONTINUA_VERDADE` · `PENDENCIA`. A coluna destino traz o destino PRINCIPAL em negrito com seta (`**→ X**`); o que vier depois
é o tratamento dos outros lugares, sem seta (a contagem do fim conta só a seta).

---

## 1. Tabela 1 — as frases que as notas mandam corrigir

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

## 2. Tabela 2 — o `CLAUDE.md` da RAIZ, frase a frase, fora das notas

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

## 3. Achados medidos fora das notas e fora da raiz (para o censo dos documentos)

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

## 4. Divergência medida contra a ordem

A ordem F71 (`docs/prompts/F71-…md:432-434`) diz que o §2 e o §4 da `ARQUITETURA.md` "já estão corrigidos". Isso vale para o que a
ficha nomeou ("nível único", "`USING (true)`": só em ARQ:51, como citação). Mas o §2 e o §4 ainda carregam frases revogadas
pela F67–F70C. No §2: ARQ:31, :34, :40, :41. No §4: :80, :85, :145, :149, :170, :175, :177-180, :190 e o §4.5 inteiro, :226-242.
A Tabela 1 (N01, N05, N13-N15, N22) e o §3 (X03-X08) detalham cada uma. **Para o raiz apontar para o ARQ §4 (decisão 09/12-7),
o ARQ §4.1, §4.3, §4.4 e §4.5 precisam ser corrigidos antes.** O §4.2 e o §4.6 estão em dia.

---

## 5. Raiz: lidas e verdadeiras (com fonte)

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

## 6. Contagens (medidas neste arquivo por grep) e as pendências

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
