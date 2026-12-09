# F71 — Censo de PLANEJAMENTO.md e ARQUITETURA.md (decisoes 6 e 7)

Medido em 09/12/2026 sobre a branch f71-documentos-alcancam-o-sistema (HEAD af63a3f5). Nada foi editado no repositorio.
Referencias "L<n>" = linha do documento em analise. Fonte entre parenteses.

Medidas de base: package.json version 1.82.0; 246 arquivos em supabase/migrations (0001 a 0247, a 0029 nao existe); `docs/PLANEJAMENTO.md` 180 linhas (ultima mudanca em git: 14/07/2026, commit 0dfbaf15); `docs/ARQUITETURA.md` 424 linhas (ultima mudanca: 09/12/2026).

---

## (A) docs/PLANEJAMENTO.md

### Cabecalho e frase de abertura
- L3: "**v1.0 · 09/07/2026 · Victor Matusita (Johnny) + Claude**". O documento nunca teve versao nova; a ultima edicao foi a F3B (14/07/2026, git log). O sistema esta na v1.82.0 (package.json:3). Cabecalho de versao = HISTORICO, e engana quem le "v1.0".
- L5: "Nenhuma linha de código antes deste plano ser validado pelo Johnny." = HISTORICO (09/07/2026). Hoje e falso como descricao do estado: ha 246 migrations e a v1.82.0 no ar. Deve virar nota de origem, nao regra vigente.

### Por secao

| Secao | Veredito | Detalhe (com fonte) |
|---|---|---|
| §1 Principios (L9-15) | VIVO, com 1 ressalva | P1 "nenhum dado real ate a F4" = CLAUDE.md regra 2; P4 "o banco protege as regras" = CLAUDE.md "Banco" e ARQUITETURA §1; P5 custo R$ 0 = regra 3. Ressalva: P1 L11 diz "pelo importador dentro do próprio sistema" e contradiz L83/L117 (ver erro 6). P3 "uma pessoa desenvolvendo" nao verificavel (PENDENCIA). |
| §2 Stack (L17-33) | PARCIALMENTE ERRADA | Ver tabela de stack abaixo. |
| §2.1 Graficos (L35-48) | VIVO (analise de decisao) | Recharts v3: package.json `recharts ^3.9.2`; ECharts/Highcharts/AG/MUI Pro proibidos = CLAUDE.md "Proibidos". |
| "O que fica de fora" (L50-60) | VIVO, 1 linha errada | Prisma/Redux/Zustand/TanStack Query/ECharts/monorepo/i18n = CLAUDE.md "Proibidos". Errada: L59 Playwright "entra na F5": Playwright esta em devDependencies (package.json:67) e CLAUDE.md "Stack" o aprova "só scripts/". Docker: o CI tem job `banco-sem-docker` (ci.yml:192), coerente. |
| Custos (L62-71) | VIVO como decisao; numeros de plano = PENDENCIA | "R$ 0", Vercel Pro do Johnny = regra 3 do CLAUDE.md. Limites do Supabase Free conferidos em 09/07/2026: nao reverificados hoje (PENDENCIA). |
| §3 Estrategia de dados (L73-85) | HISTORICO + 1 erro | Seed ficticio e go-live por scripts: `scripts/import/` existe (carga.ts, guard.ts), `npm run carga` (package.json:23) = VIVO. ERRADO: L83 "Sem tela — ... o sistema não tem importação" (existe `src/app/(app)/admin/importar` e a RPC `importar_ativos_substituir`; CLAUDE.md regra 2 e ARQUITETURA §6). Numeros do seed (~1.200 ativos, 5 filiais, 7 meses) = HISTORICO de julho/2026. |
| §4 F0 (L91-94) | HISTORICO + 1 erro | ERRADO: L92 "e-mails só `@wap.ind.br`", "entra como **operador**": os dominios sao dado por empresa (tabela `empresa_dominios`, ARQUITETURA.md:82-84) e ha quatro cargos (`dev ⊃ admin ⊃ operador ⊃ consulta`, CLAUDE.md "Modelo de acesso"). |
| §4 F1, F2 (L96-104) | HISTORICO (concluidas) | "5 filiais" no seed e "13 tipos" implicito: hoje 16 tipos (src/lib/types/database.ts:2644-2660), filiais por empresa (`filiais.empresa_id`, database.ts:451). |
| §4 F3 (L106-109) | HISTORICO + 2 erros | ERRADO: L107 "senha → cookie assinado ... auto-refresh de 60 s": a senha vira bcrypt DENTRO do banco e a entrada e a porta publica `/r/<slug>/relatorios` com cookie `wap_porta` (supabase/migrations/0211 linhas 8-16, 0212; src/lib/auth/porta-rotas.ts:19; src/lib/actions/senhas.ts:25). Gestao em `admin/senhas` continua valida (existe). |
| §4 F3B (L111-114) | HISTORICO (concluida) | Itens por quantidade, as-of, snapshot v2: existem (src/lib/queries/itens.ts, `rel_estoque_asof_filiais`). |
| §4 F4 (L116-119) | HISTORICO | Numeros "1.179 ativos, 423 saídas, 291 devoluções" sao de julho/2026 (ANALISE-PLANILHA-F4.md). ERRADO: L117 "Nenhuma tela nova — o sistema não tem importação" e L119 "`grep importador src/` = zero" (o grep hoje acha 2 arquivos de teste: src/components/layout/confirmacao-digitada-fronteira.test.ts, src/lib/import/enums-sql.test.ts; e o import por filial existe desde a F-posterior, spec §10.2). |
| §4 F5 (L121-122) | HISTORICO (backlog de julho) | Parte ja feita: kits (`src/lib/queries/kits.ts`, `admin/kits`), dark mode (`next-themes` em package.json:39), estoque minimo (`src/lib/relatorios/medidor-minimo.ts`). Lista inteira desatualizada. |
| §5 Ordem das telas (L124-132) | HISTORICO | Plano de construcao de F2-F3; item 7 repete o erro "F4 não cria telas". |
| §6 Definicao de pronto (L134-141) | INCOMPLETA/DEFASADA | Ver comparacao com a regra 7 abaixo. |
| §7 Riscos (L143-152) | HISTORICO | Riscos de julho/2026 (seed x sujeira real, ensaio na F4). O risco de continuidade em contas pessoais segue citado, estado atual = PENDENCIA. |
| §8 Checklist F0 (L154-164) | HISTORICO (stale) | 7 itens, 2 marcados `[x]`, 5 abertos desde 09/07/2026 (L156,158,160,161,162) — todos resolvidos na pratica (o sistema existe) mas nunca fechados no documento. |
| §9 Execucao com Claude Code (L166-180) | VIVO no essencial, 1 erro | Modo AUTONOMO e "uma ordem por sessao" = CLAUDE.md "Modo de operação" e README das ordens. ERRADO: L173 "`docs/prompts/F0…F5`" (hoje 97 arquivos em docs/prompts, ate F70C+; `docs/prompts/README.md` existe, 106 linhas). L180 "As ordens F2–F4 assumem a estrutura de pastas" = historico. |

### Stack: §2 x package.json x CLAUDE.md "Stack"

| Item da §2 | Verdade hoje | Fonte |
|---|---|---|
| Next 16.2.x "é a atual" (L21) | ERRADO: 16.3.5 | package.json:38 |
| React 19, TS strict, Tailwind v4, shadcn, Recharts v3, supabase-js+ssr, Zod+RHF, TanStack Table, PapaParse, date-fns | VIVO | package.json:26-52; CLAUDE.md "Stack" |
| "Postgres 15+" (L25) | defasado: Postgres 17 = major de producao | ci.yml:195; ARQUITETURA.md:311 |
| "ESLint + Prettier; Vitest pontual" (L33) | ERRADO: nao ha Prettier em package.json (so `eslint ^9`, `lint` = `eslint`); Vitest e a malha principal (+ happy-dom + @testing-library, projeto `dom`) | package.json:54-73; CLAUDE.md "Stack" (Dev) |
| Pecas que faltam na tabela | ExcelJS, docxtemplater, pizzip, docx-preview, sonner, seedrandom, @faker-js/faker, tsx, Playwright (scripts), happy-dom, @testing-library | package.json; CLAUDE.md "Stack" |
| Deploy Vercel Pro (L32) | VIVO | CLAUDE.md regra 3 |

### §6 Definicao de pronto x regra 7 (e 8) do CLAUDE.md

Regra 7: `npm run lint` e `npm run build` limpos; checklist da ordem autoverificado item a item; resumo final com checklist, decisoes em DECISOES.md e pendencias. Regra 8: bump de versao + entrada em `src/lib/versoes/registry.ts` + tag `v<versao>`.
- Em comum: lint/build limpos (L136); nenhum dado real (L139 = regra 2); migration versionada (L140 = "Banco" do CLAUDE.md).
- ERRADO/DEFASADO: L137 "cookie de visualização (a partir da F3) não abre rota de operação" (a porta publica e `/r/**`, cookie `wap_porta`); L141 "deploy de preview conferido na Vercel" nao e criterio da regra 7.
- AUSENTE da §6 e presente no CLAUDE.md: `npm run test` (Vitest) e os roteiros de banco (`db:test`, CI `banco-sem-docker` required check); `npm run db:lock` no commit de migration (CLAUDE.md "Documentos-fonte" 3); checklist autoverificado + resumo + ata em DECISOES.md (regra 7); versao + registry + tag (regra 8); "Tela funciona em notebook e celular" (L138) nao aparece no CLAUDE.md (segue como criterio de produto, PENDENCIA se continua exigido).

### Erros do PLANEJAMENTO (frases/blocos errados ou envelhecidos hoje): 13
1. L3 cabecalho "v1.0 · 09/07/2026" (sem versao viva; sistema v1.82.0).
2. L5 "Nenhuma linha de código antes deste plano ser validado".
3. L21 Next "16.2.x é a atual" (16.3.5).
4. L25 "Postgres 15+" (17).
5. L33 "ESLint + Prettier; Vitest pontual" (sem Prettier; Vitest e a malha).
6. L59 Playwright "entra na F5" (ja em devDependencies, so scripts/).
7. L83, L117, L119, L132 "o sistema não tem importação / nenhuma tela nova / grep importador = zero" (4 locais; `admin/importar` existe). Contradiz o proprio L11.
8. L92/L94 "@wap.ind.br so" e "entra como operador".
9. L107 "cookie assinado / auto-refresh 60 s" na senha de acesso.
10. L137 "cookie de visualização ... não abre rota de operação".
11. L134-141 §6 sem teste/db:lock/ata/versao (regras 7 e 8).
12. L173 "docs/prompts/F0…F5" (97 arquivos).
13. L154-162 checklist com 5 de 7 itens abertos desde 09/07.
(Itens 1-2, 11, 13 sao "envelhecidos"; 3-10, 12 sao falsos na letra.)

---

## (B) docs/ARQUITETURA.md

### §2 e §4 ja reescritos?
- §4 SIM: a nota esta em L51: "*(Reescrito em 22/09/2026, na reauditoria de dívida técnica — passo 5, item AF. ...)*" (a nota fica no topo do §4, L51, e nao no §2). As emendas F67 (L58-59), F70 (L61-64), F70B (L66-72), F70C (L74-78) estao presentes; §4.1 a §4.4 e §4.6 batem com o codigo (cargo em `membros`, `papel_na_empresa`, `e_dev()` removida na `0193`: confirmada L125 e supabase/migrations/0193_contracao_assinaturas_antigas.sql:59 `drop function public.e_dev();`).
- §2 NAO: a nota de 22/09/2026 cobre so o §4. A tabela do §2 (L27-41) nao foi reescrita e tem 4 frases erradas (abaixo). Das 30 tabelas de `public` (database.ts) o §2 cita 15 (ativos, movimentacoes, motivos, filiais, itens, lancamentos_item, relatorios_gerados, senhas_acesso, termos_gerados, anotacoes, import_logs, profiles, empresas, membros, plataforma_admins); faltam 15: colaboradores, empresa_dominios, operador_filiais, eventos_admin, tipos_item, kits_modelos, pendencias_item, porta_tentativas, sessoes_visualizador, backups_migration, ambiente, import_prefixos_patrimonio, import_termos_categoria, import_termos_estado, unidades_apelidos. Omissao, nao erro.

### Frases que descrevem o sistema errado hoje

| # | Linha | Frase | Verdade e fonte |
|---|---|---|---|
| 1 | L31 | "5 filiais oficiais" | Filial e cadastro POR EMPRESA (`filiais.empresa_id`, src/lib/types/database.ts:451); "5" e a WAP (CLAUDE.md abertura), nao o universo. |
| 2 | L34 | `senhas_acesso`: "hash scrypt" | bcrypt dentro do banco, por empresa (supabase/migrations/0211_porta_gestao_senhas.sql:10-16; src/lib/actions/senhas.ts:25). scrypt so nas senhas antigas, que "nao abrem a porta nova" (senhas.ts:112). |
| 3 | L39 | `empresas`: "hoje só a WAP ... Nenhuma tela lê ainda" | A tela le: `contexto_da_sessao` (0231), `contexto_com_marca` (0238), seletor de empresa, marca na moldura (o proprio doc diz, L61-72). |
| 4 | L89 e L223 | `membros` "hoje só a WAP" / modelo de termo "hoje só a WAP" | Multi-empresa existe em codigo e nas emendas F70-F70C (L61-78). Contagem real de empresas em producao = PENDENCIA (nao toquei banco). L223 (termo so da WAP) e verdadeiro (`empresas_com_modelo_de_termo`, 0192) — manter. |
| 5 | L170 e L175 | "**doze** checagens de integridade" / "o SQL das doze" | 13 em `CHECAGENS` (src/lib/queries/dev.ts:217-299: ..., 12ª `reserva_aberta`, 13ª `kit_motivo_orfao`) + a 14ª `login_divergente_do_vinculo` em `CHECAGENS_DE_DIAGNOSTICO` (dev.ts:338, fora do alarme). O proprio §10 (L345) ja fala em 14ª. L171-174 enumera so ate a 12ª. |
| 6 | L228-230 | Visualizador: "hash `crypto.scrypt` **nativo** ... cookie httpOnly assinado (HMAC), válido só em `/relatorios/**`" | bcrypt no banco; cookie `wap_porta`; rotas em `/r/<slug>/relatorios/**` (porta-rotas.ts:19; 0212). |
| 7 | L231-234 | "`resolverAcessoRelatorio()` ... visualizador por senha recebe o client administrativo (service_role)" | O modo `viewer` SAIU na F68: devolve so `{modo:'operador'}` com o client de sessao (src/lib/auth/acesso.ts:507-529). O visualizador fala so por duas funcoes de `anon` (src/lib/supabase/publico.ts). O proprio CLAUDE.md da raiz repete o erro ("queries dele rodam ... com o client administrativo"; fora do escopo deste censo, mas e a mesma frase). |
| 8 | L241-242 e L369 | `auth/senha-sessao.ts`, `auth/view-cookie.ts` listados como pecas | Nenhum dos dois existe em src/lib/auth (ls). L372 ja diz que `senha-sessao.ts` foi removido (correto). |
| 9 | L304 | "Acesso por senha — as rotas de relatório também aceitam o cookie de visualização (ver §4)" | Nao aceitam: `(app)/relatorios/**` so atende operador (auth/CLAUDE.md:85-91). |
| 10 | L308 | "`0001`→`0145`" | 0001→0247, 246 arquivos. As emendas ja mostraram que o intervalo envelhece (F19, F59, F60). |
| 11 | L82-83 | login "restrita aos domínios corporativos — `@wap.ind.br`, `@stefanini.com`, `@latam.stefanini.com`" | Lista e DA EMPRESA (L83-84 diz isso na mesma frase); os tres literais sao o retrato da WAP e leem como universo. Nit. |
| 12 | L1, L3 | Titulo "Arquitetura — Estoque TI WAP"; "Estoque TI WAP" | O nome do PRODUTO e "Estoque TI"; a sigla vem da empresa (src/lib/identidade/sistema.ts:23-24). Nit (CLAUDE.md abertura ainda usa "Estoque TI WAP"). |

Frases erradas na ARQUITETURA: 10 falsas na letra (itens 1-10) + 2 nits (11, 12) = 12 no total.

Buscas que NAO acharam erro (confirmado vivo): "contexto_da_sessao" (usado corretamente como mecanismo da empresa escolhida, L62, 0231); "e_dev()" (corretamente dito removido, L125); "le tudo" (L92 ja qualificado "da EMPRESA dele" desde a F66); `dominios-email.ts` como login (L84 e L342 ja dizem "retrato da WAP para a ajuda"; auth/CLAUDE.md confirma, nenhum formulario o le); "mono-empresa" (zero ocorrencias); 16 tipos de movimentacao (L45 = enum database.ts:2644-2660); 7 templates de termo (L292 = 7 arquivos em src/templates/termos).

### §10 "Quero mudar X → mexo em Y": caminhos mortos
- Linhas da tabela: 55 (L319 a L373).
- Conferi cada caminho com arquivo/diretorio em `git ls-files` (3.540 arquivos) por script (nome inteiro ou sufixo do caminho) e 44 simbolos citados com grep em src/ e scripts/ (todos existem).
- Caminhos mortos em §10: **2**
  1. L356: `queries/relatorios/estoque.ts` (onde estaria `itensReservadosDeEstado`). Nao existe. Real: `src/lib/relatorios/montagem/estoque.ts` (grep `itensReservadosDeEstado`: montagem/estoque.ts e estoque.test.ts).
  2. L369: `view-cookie.ts` ("o proxy ... apaga o cookie antigo (`view-cookie.ts`)"). O arquivo nao existe mais; o cookie antigo e so lembranca.
- Caminho ja assinalado como removido (nao e ponteiro morto): L372 `senha-sessao.ts` ("foi removido").
- Mortos fora do §10 (mesmo documento): L241 `auth/senha-sessao.ts`, L241 `auth/view-cookie.ts`, L299 `src/lib/queries/relatorios/itens.ts` (a leitura `lerSaldoItensEmNiveis` mora em `src/lib/queries/itens.ts`; `relatorios/itens.test.ts` existe), L308 `schema.sql` (aposentado, texto ja diz). Total de caminhos mortos no documento todo: 6 ocorrencias (4 arquivos distintos mortos alem de schema.sql): senha-sessao.ts, view-cookie.ts (2x), relatorios/itens.ts, estoque.ts relativo.
- Link `supabase/rollback/F62-*` (L319) e glob e resolve (F62-1-copia-de-volta.sql, F62-2-desfaz.sql).

### Linhas que faltam no §10
- "Quem ve as versoes" (`/versoes`, `src/app/(app)/versoes/page.tsx`, `src/lib/versoes/registry.ts`, `VERSOES[0]`, `cobertura-changelog.test.ts`): NAO existe linha. `grep -i versoes|versões|VERSOES` no documento so acha `registry.ts` da AJUDA (L352, L389, L399). A pagina /versoes ja usa a empresa escolhida so para o cabecalho (page.tsx:8-24), nao filtra por empresa. Regra 8 do CLAUDE.md e src/lib/versoes/CLAUDE.md cobrem o "como", mas ARQUITETURA nao aponta para eles.
- "Escrever na ajuda sobre a empresa" (texto de ajuda que cita a empresa/sigla/dominios): NAO existe linha. Existe so a linha generica L373 ("o que o operador ve numa tela → a tela e a pagina correspondente da documentacao (§11)") e L368 (rota nova → matriz COBERTURA). `src/lib/ajuda/CLAUDE.md` (1,2 KB) nao menciona empresa. O unico ponto com a empresa na ajuda e o retrato `src/lib/auth/dominios-email.ts` (L342, "ate a F71").

### Resumo dos numeros (devolvidos tambem na resposta)
- PLANEJAMENTO: 13 frases/blocos errados ou envelhecidos (9 falsos na letra, 4 envelhecidos).
- ARQUITETURA: 12 frases (10 falsas + 2 nits); §2 nao reescrito (4 das frases), §4 reescrito (22/09/2026) mas com o §4.5 e o L304 ainda no modelo anterior a F68.
- §10: 55 linhas, 2 caminhos mortos, 0 das 2 linhas pedidas ("quem ve as versoes", "escrever na ajuda sobre a empresa") existem.
