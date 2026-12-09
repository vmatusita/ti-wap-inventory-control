# Planejamento de Desenvolvimento — Estoque TI

**v2.0 · 09/12/2026** · Victor Matusita (Johnny) + Claude · reescrita da F71 sobre a v1.0 de 09/07/2026

A [`ESPECIFICACAO.md`](./ESPECIFICACAO.md) define **o quê** o sistema é. Este documento continua sendo a **nº 2 da autoridade** (ordem em `CLAUDE.md`, "Documentos-fonte"), mas **só pelo que ainda manda**: a stack e o porquê dela (§2 e §2.1), o que fica de fora, os custos como decisão e a definição de pronto (§6). O resto é o plano de julho de 2026, preservado sem apagar e marcado como histórico.

**Como distinguir.** O que está fora de um bloco `> **Histórico (data)**` descreve o sistema de hoje (09/12/2026, versão 1.82.0 no ar; a F71 entrega a 1.83.0). O que está dentro de um bloco assim é o texto de julho, mantido como foi escrito, e **não** vale como descrição do sistema. A lista fechada de dependências vive no [`CLAUDE.md`](../CLAUDE.md) ("Stack"); aqui ficam as razões. A numeração das seções não mudou — o `CLAUDE.md` e o código citam §2 e §6 por número.

> **Histórico (09/07/2026) — o cabeçalho original**
>
> # Planejamento de Desenvolvimento — Estoque TI WAP
>
> **v1.0 · 09/07/2026 · Victor Matusita (Johnny) + Claude**
>
> A [`ESPECIFICACAO.md`](./ESPECIFICACAO.md) define **o quê** o sistema é. Este documento define **como e em que ordem** ele será construído. Nenhuma linha de código antes deste plano ser validado pelo Johnny.
>
> *Nota de 09/12/2026: o sistema foi construído e está em produção; a frase do plano de julho valia até a validação do Johnny e hoje é só a origem do documento.*

---

## 1. Princípios do plano

Os que continuam valendo, cada um com a regra que os mantém:

1. **Nenhum dado real fora de uma carga de go-live.** Dev, teste e demonstração rodam com dado fictício de estrutura idêntica à real; dado real só entra por carga de go-live ou pelo import de startup por filial — regra 2 do `CLAUDE.md`. O dia a dia é 100% manual.
2. **O banco protege as regras, a UI só facilita.** Máquina de estados e permissões vivem no Postgres; se a interface tiver bug, o dado não corrompe — `CLAUDE.md`, "Convenções › Banco", e `ARQUITETURA.md` §1.
3. **Custo R$ 0.** Só serviço em plano gratuito ou já pago pelo Johnny; nenhuma biblioteca com licença comercial — regra 3 do `CLAUDE.md`. Detalhes na seção de custos.

> **Histórico (09/07/2026) — os princípios do plano de julho, como foram escritos**
>
> 1. **Nenhum dado real até a F4.** Desenvolvimento, testes e demonstrações rodam com dados fictícios de estrutura idêntica à real. Os dados reais só entram quando a WAP quiser, pelo importador dentro do próprio sistema — não existe "fase de migração" fora do app, nem sincronização automática com planilhas.
> 2. **Demonstrável cedo.** Cada fase termina com algo clicável; na F3 já dá para mostrar os relatórios para quem recebe o e-mail hoje, sem ter exposto nenhum dado real.
> 3. **Uma pessoa desenvolvendo.** Fases pequenas, sem dependência cruzada, com critério de pronto objetivo — dá para parar e retomar sem se perder.
> 4. **O banco protege as regras, a UI só facilita.** Validações críticas (máquina de estados, permissões) vivem no Postgres; se a interface tiver bug, o dado não corrompe.
> 5. **Custo R$ 0 para a empresa.** Só serviço em plano gratuito ou já pago pelo Johnny (a conta Vercel Pro dele); nenhuma biblioteca com licença comercial. Detalhes na seção de custos.
>
> *Nota de 09/12/2026: o 1 e o 5 sobrevivem acima, reescritos (regras 2 e 3 do `CLAUDE.md`); o 4 é o princípio 2 acima. O 2 (demonstrável cedo, "na F3") e o 3 ("uma pessoa desenvolvendo") descreviam o caminho até o go-live. O "importador dentro do próprio sistema" do 1 não é a regra de hoje: a carga global saiu por scripts e o import de startup existe por filial em `admin/importar` (regra 2 do `CLAUDE.md`).*

## 2. Stack

Conferida em 09/12/2026 contra o `package.json` e o `CLAUDE.md` ("Stack"). A versão exata de cada peça é a do `package.json`; esta tabela diz **o papel e o porquê**.

| Peça | Escolha | Papel | Por quê |
|---|---|---|---|
| Framework | **Next.js 16 (App Router, Turbopack) + React 19 + TypeScript (strict)** | Rotas, páginas, Server Components e Server Actions | Linha 16 (`next` 16.3.5 no `package.json`); leitura sempre fresca casa com relatórios; escrita só por Server Action com Zod |
| Estilo | **Tailwind CSS v4** | Utilitários de CSS | Preferência do Johnny; par natural do shadcn |
| Componentes | **shadcn/ui** (sobre Radix) | Tabela, form, dialog, select, toast… | Componentes prontos e acessíveis, sem lock-in (o código fica no repositório); `src/components/ui/` não se edita sem motivo documentado |
| Gráficos | **Recharts v3** via componente `chart` do shadcn | Barras, donut, KPIs do relatório | Análise completa na §2.1 — o `chart` do shadcn usa Recharts por baixo; cobre os gráficos da spec §7 |
| Backend | **Supabase** (Postgres 17, Auth, RLS, Realtime, Storage) | Banco, login por convite, permissões, atualização ao vivo nas páginas de relatório, arquivos dos termos | Decisão de 09/07/2026. O Postgres 17 é o major de produção e o do CI (`.github/workflows/ci.yml`, job `banco-sem-docker`); o "15+" de julho envelheceu |
| Cliente do banco | **@supabase/supabase-js + @supabase/ssr** | Acesso ao Postgres no servidor e no cliente | Padrão oficial para App Router; respeita a RLS por sessão |
| Tipos do banco | **Supabase CLI → `gen types`** (`npm run db:types`) | Tipos TS gerados do schema | Uma fonte de verdade (o banco); sem ORM duplicando o modelo; o gate `db:types:diff` do CI barra a deriva |
| Validação | **Zod + react-hook-form** (+ `@hookform/resolvers`) | Schemas de formulário e de Server Action | A mesma definição valida no navegador e no servidor |
| Tabelas ricas | **TanStack Table** (via data-table do shadcn) | Listas com filtro, ordenação e paginação | Padrão maduro; o data-table do shadcn já vem montado sobre ele |
| Planilhas e CSV | **PapaParse** (CSV) · **ExcelJS** (`.xlsx`, só no servidor) | PapaParse: ler os CSVs do import e gerar o CSV dos exports das listas (`src/lib/csv.ts`) · ExcelJS: ler o `.xlsx` do import de startup (`src/lib/import/xlsx.ts`), só no servidor | PapaParse lida com a codificação e o `;` dos arquivos reais; ExcelJS fica em `serverExternalPackages` |
| Termos `.docx` | **docxtemplater + pizzip** (servidor) · **docx-preview** (navegador) | Gerar os termos a partir dos 7 modelos tagueados em `src/templates/termos/` e pré-visualizar | Licenças abertas; os 7 modelos se editam por script (`scripts/termos/`), nunca abrindo no Word: salvar no Word reescreve o XML e quebra as tags do docxtemplater em silêncio (`scripts/termos/CLAUDE.md`) |
| Tema | **next-themes** | Modo escuro opt-in no menu do usuário | Já estava no `package.json`; ligado sem dependência nova (`DECISOES.md`, revogação do "tema claro por design") |
| Datas e avisos | **date-fns** (`ptBR`) · **sonner** | Formatação e contas de data; toasts | Leves e tree-shakeable |
| Deploy | **Vercel** — conta **Pro já paga do Johnny** | Produção e prévia por branch | O Hobby gratuito é restrito por fair use a uso pessoal **não comercial** e não serve para sistema de empresa; o Pro dele cobre sem custo novo (regra 3 do `CLAUDE.md`) |
| Qualidade | **ESLint** · **Vitest** (+ **@testing-library/react**, `/dom`, `/user-event` e **happy-dom** no projeto `dom`) · **Playwright** (só `scripts/`) · roteiros SQL (`npm run db:test`) | Lint; testes de função pura, de componente (render estático em `*.test.tsx`, interação em `*.dom.test.tsx`) e de banco; navegação automatizada dos scripts | Vitest é a malha principal, não um teste "pontual" como no plano de julho; a regra crítica de banco é testada no próprio Postgres, não só na UI |
| Dev e scripts | **tsx** · **@faker-js/faker** (pt_BR) · **seedrandom** · **Supabase CLI** | Scripts de seed, reset, carga e rotinas de banco | Só em `scripts/`; o seed é fictício e determinístico |

A **lista fechada** (o que é permitido e o que é proibido) é a do `CLAUDE.md` ("Stack"); dependência fora dela exige aprovação do Johnny. O `CLAUDE.md` cita Prettier ao lado do ESLint, mas o repositório não tem formatador: o Prettier não está no `package.json` nem tem config, e o ESLint (`eslint.config.mjs`) só aplica as regras do Next e do TypeScript (`DECISOES.md:7195`). O `next-themes` (`package.json`) está em uso e também não consta da lista do `CLAUDE.md`. As duas divergências são pendência da F71.

### 2.1 Gráficos: Recharts × alternativas (análise pedida em 09/07/2026)

O que os relatórios precisam (spec §7): barras (mensal, motivos), listas ordenadas por valor, KPIs, donut opcional, tooltip, tempo real e export. Não precisam de mapa, milhões de pontos nem drill-down infinito.

| Biblioteca | Licença/custo | Ponto forte | Veredito para este projeto |
|---|---|---|---|
| **Recharts v3** ✅ | MIT, grátis | É a base do componente `chart` do shadcn — mesmo design system do resto do app; API React declarativa; v3 atual e ativa | **Escolhida.** Cobre 100% dos gráficos da spec com o menor custo de manutenção para um dev solo |
| Apache ECharts | Apache-2.0, grátis | O mais próximo de Power BI em interação: dataZoom, brush, drill-down, toolbox de export, datasets enormes | Poder que a spec não pede hoje; exige wrapper React, tema manual fora do shadcn e bundle maior. **Upgrade natural na F5** se pedirem exploração interativa pesada |
| Tremor (Vercel) | Apache-2.0, grátis | Blocos de dashboard prontos (KPI, bar list) | Usa Recharts por baixo; o `chart` do shadcn + nossos componentes já cumprem o mesmo papel |
| Nivo | MIT, grátis | Visual bonito por padrão, muitos tipos | Tema próprio ao lado do shadcn = dois design systems no mesmo app, sem ganho real |
| Chart.js | MIT, grátis | Canvas, rápido | Menos "React-way"; integrar tooltip/tema custa mais |
| Highcharts / AG Charts / MUI X Charts Pro | **Licença comercial paga** | O visual mais "BI de caixinha" | **Fora** pela regra de custo zero |

**Conclusão:** a sensação "Power BI" que as filiais vão ter vem menos da biblioteca e mais da UX que já está na spec — filtros de período/filial, KPIs, clique-para-ver-a-tabela, tempo real e export. Recharts entrega isso integrado ao shadcn. Se um dia pedirem zoom/brush/drill-down de verdade, troca-se **um gráfico específico** por ECharts (os dados vêm das mesmas views do banco) — mudança localizada e ainda R$ 0.

*Em 09/12/2026 o quadro vale como decisão: o `package.json` traz `recharts` na linha 3, e o `CLAUDE.md` mantém ECharts, Highcharts, AG Charts e MUI X Pro na lista de proibidos. O "upgrade natural na F5" do ECharts é só uma porta aberta: nenhum pedido de zoom ou drill-down apareceu até hoje.*

### O que fica de fora (e por quê)

- **Prisma / Drizzle** — redundante: o modelo vive no Postgres (migrations SQL + RLS + trigger) e os tipos vêm do `gen types`. Um ORM aqui só duplicaria o schema. (O plugin Prisma local instalado não será usado neste projeto.)
- **Redux / Zustand / TanStack Query** — o estado do servidor chega via Server Components e Realtime; estado local de formulário fica no react-hook-form. Se surgir necessidade real de cache no cliente, reavalia-se na F5.
- **Power BI** — descartado na v1 (decisão de 09/07, spec §7); o Postgres fica aberto para conexão futura.
- **Highcharts, AG Charts, MUI X Charts Pro** — as opções mais "Power BI de caixinha" têm **licença comercial paga**; violam a regra de custo zero.
- **Apache ECharts** — gratuito (Apache-2.0) e o mais próximo de Power BI em interatividade, mas fica fora da v1 por complexidade, não por custo (§2.1); documentado como upgrade da F5.
- **Monorepo / Turborepo** — é um app só.
- **i18n** — sistema interno, só pt-BR.
- **Testes E2E (Playwright) como malha do produto** — custo alto para uma pessoa. O Playwright entrou **só em `scripts/`** (prévias, smoke e medições, MIT; `CLAUDE.md`, "Stack"); o produto é coberto por Vitest nas funções puras, por componentes e pelos roteiros de banco.
- **Docker / infra própria** — Supabase e Vercel gerenciam tudo. O CI não usa Docker: o job `banco-sem-docker` sobe o Postgres 17 como serviço do GitHub Actions; o ambiente local usa o Supabase CLI (`supabase start`) só se necessário.

### Custos — regra: R$ 0 para a empresa

A regra é a 3 do `CLAUDE.md` e continua valendo. Os números de plano abaixo foram **conferidos em 09/07/2026** e não foram reverificados em 09/12/2026 — valem como a decisão de custo, não como cotação atual.

| Serviço | Plano | Custo novo | Observações |
|---|---|---|---|
| Supabase | **Free** | R$ 0 | 500 MB de banco (anos de folga p/ ~1,2k ativos), Auth até 50k usuários, Realtime 200 conexões simultâneas e 2M mensagens/mês, 1 GB de storage, **2 projetos gratuitos** — exatamente o que o plano usa: produção + ensaio do importador. **Pausa após 1 semana sem requisição**: religa no painel em segundos; com uso diário não acontece |
| Vercel | **Pro (conta que o Johnny já paga)** | R$ 0 | O Hobby gratuito é restrito por fair use a **uso pessoal não-comercial** — não serve para sistema interno de empresa. Como o Pro já está pago, nada muda no bolso |
| Next.js 16, shadcn/ui, Recharts, Zod, TanStack Table, PapaParse, date-fns | open source | R$ 0 | Licenças MIT/Apache — nenhuma licença comercial em nada do projeto |
| Upgrade futuro (opcional) | Supabase Pro US$ 25/mês | só se a WAP pagar | Backup diário gerenciado, sem pausa por inatividade, mais compute — **não é pré-requisito de nada** neste plano |

Ponto de atenção que continua: produção em contas do Johnny (Vercel Pro pessoal + Supabase) custa zero e funciona, mas cria dependência dele — risco de continuidade aceito e documentado; o estado atual das contas é pendência de confirmação do Johnny.

## 3. Estratégia de dados

**Hoje:** o go-live passou. A regra viva é a **regra 2 do `CLAUDE.md`** — nunca dado real em seed, fixture, teste, comentário ou screenshot; dado real só entra pela carga global inicial (`scripts/import/`, `npm run carga`, com guardas anti-produção) ou, por filial, pelo import de startup em `admin/importar` (só *Substituir tudo*, spec §10.2). O dia a dia é **100% manual**, sem sincronização recorrente. O seed fictício (`npm run db:seed`) segue sendo o único dado de dev e jamais roda em produção depois do go-live (regra 5).

> **Histórico (09/07/2026) — a estratégia de dados do plano de julho, como foi escrita**
>
> ```
>  F1 ────────────── F3          F4                depois
>  [ seed fictício ]──► demo ──► [reset] ──► [carga ÚNICA via scripts] ──► operação 100% manual
>                                                 │
>                                                 └─ relatório de inconsistências p/ revisão
> ```
>
> 1. **Dev/demonstração (F1–F3):** seed **fictício e determinístico** — ~1.200 ativos nas proporções reais (42% notebooks, 28% celulares, 25% monitores, 4% desktops, 1,5% tablets; ~70% em uso, ~5% em estoque, ~10% reserva técnica…), ~700 movimentações espalhadas por 7 meses com sazonalidade parecida, 5 filiais, nomes de pessoas **gerados** (nenhum colaborador real), chamados e termos variados, incluindo casos-limite de propósito (ativo sem patrimônio, devolução com itens faltantes, triagem parada). Gráficos ficam com cara de verdade e a demo não expõe ninguém.
> 2. **Go-live (F4):** reset do seed → o Johnny roda os **scripts de carga** (`scripts/import/`) com os 3 CSVs: dry-run → relatório de inconsistências → carga em ordem cronológica recalculando os estados. Idempotente dentro da janela do go-live. **Sem tela — decisão de 09/07/2026: o sistema não tem importação.**
> 3. **Ensaio geral antes do go-live:** rodar o importador com as planilhas reais **em projeto Supabase de teste** (sem carga na produção) para calibrar os De→Para da spec §5 com zero risco.
> 4. **Depois do go-live:** planilhas viram só-leitura (cutover); os scripts ficam no repositório apenas como ferramenta de emergência. A única entrada de dados passa a ser a **operação manual** — que é o produto: mais prática que o Excel (facilitadores da F2 e kits da F5).
>
> *Nota de 09/12/2026: o item 2 dizia que o sistema não tinha importação; o import de startup por filial existe (`admin/importar`, regra 2 do `CLAUDE.md`). Os números do seed e as planilhas da carga única são os de julho de 2026.*

## 4. Fases

As fases de julho (F0 a F5, abaixo) são **histórico**. O andamento real de cada fase está em `README.md` e `CHANGELOG.md`, e cada fase é uma ordem de serviço em `docs/prompts/` (o fluxo, em `docs/prompts/README.md`). As fases F45 a F73 têm ficha no [`PLANO-MULTIEMPRESA.md`](./PLANO-MULTIEMPRESA.md) (§5, a preparação F45–F61; §7, a virada multiempresa F62–F73).

> **Histórico (09/07/2026) — as fases F0 a F5, como foram planejadas**
>
> **Execução: cada fase é uma ordem de serviço rodada no Claude Code** (ver seção 9 e `docs/prompts/`). As estimativas abaixo em "sessões de ~2–3h" foram feitas pensando em codar à mão; com o Claude Code executando em **modo autônomo** (seção 9), cada fase tende a virar **1–3 rodadas de prompt** — o esforço total cai bastante. Os critérios de pronto continuam os mesmos, autoverificados pelo Claude, com rastro auditável (resumos + `docs/DECISOES.md` + git) para o Johnny revisar quando quiser.
>
> ### F0 — Fundação (4–5 sessões)
> - **Entrega:** repositório organizado, Next.js + Tailwind + shadcn instalados, projeto Supabase criado, login por convite funcionando (admin convida → pessoa recebe e-mail → define senha → entra como **operador**; e-mails só `@wap.ind.br`, validado também no banco), layout base (sidebar, header, tema claro), deploy na Vercel com variáveis de ambiente.
> - **Fora do escopo:** qualquer tela de dados.
> - **Pronto quando:** duas contas de operador logam **em produção** e veem o layout vazio; convite fora de `@wap.ind.br` é recusado.
>
> ### F1 — Banco + dados fictícios (3–4 sessões)
> - **Entrega:** `schema.sql` revisado e quebrado em migrations versionadas; tipos TS gerados; **script de seed fictício** (item 3.1) com reset; views de relatório respondendo.
> - **Fora do escopo:** telas.
> - **Pronto quando:** seed roda e resseta com um comando; `v_estoque_atual` e `v_movimentacoes_mes` retornam os números do seed; a anon key sem sessão não lê nada (teste manual de RLS).
>
> ### F2 — Operação (7–8 sessões)
> - **Entrega:** lista de ativos (busca + filtros filial/categoria/status), ficha do ativo com linha do tempo, **nova movimentação** (fluxo rápido, em lote — notebook+monitor+celular do mesmo chamado de uma vez), estorno, validações Zod espelhando a máquina de estados, e os **facilitadores anti-Excel** (data default, atalho `N`, "repetir última", "duplicar" da linha do tempo).
> - **Fora do escopo:** relatórios, importador, admin de usuários.
> - **Pronto quando:** o ciclo compra → saída → devolução → triagem → estoque é registrável de ponta a ponta na interface, com os erros certos ao tentar transições inválidas.
>
> ### F3 — Relatórios (5–6 sessões)
> - **Entrega:** `/relatorios/[filial]` + consolidado, com tudo da spec §7: KPIs, movimentações por mês, disponíveis por modelo, reservados com chamado, manutenção caso a caso, motivos, pendências, últimas movimentações (com observações), resumo do período no formato do e-mail, export CSV/impressão. Realtime atualizando a página aberta. **+ Relatório gerado da semana** (spec §7.1): snapshot interativo congelado e versionado, com histórico — o clique que substitui o ritual de sexta-feira. **+ Acesso por senha** (spec §3): visualizador entra sem conta (senha → cookie assinado; gestão de senhas com rótulo e revogação em `admin/senhas`; auto-refresh de 60 s no lugar do realtime). (O mockup `mockups/dashboard-relatorio.html` é a referência visual.)
> - **Fora do escopo:** acessórios por quantidade (movido para a F3B) · export CSV das páginas de relatório (removido na F3B).
> - **Pronto quando:** demo com dados fictícios validada com 2–3 pessoas que recebem o e-mail hoje (inclusive de filial).
>
> ### F3B — Relatórios v2 (formato do e-mail) — plano aprovado em 14/07/2026
> - **Entrega:** relatório reestruturado no **formato do e-mail** (3 grupos — equipamentos principais, acessórios/periféricos, componentes — + tabelas detalhadas de Saídas e Entradas + transferências). Nasce o controle de **itens por quantidade** (catálogo `admin/itens` + tela de lançamento `/itens` com saldo/atrelados/falta, antecipado da F5), as **anotações** na linha do tempo do ativo, e a reconstrução **as-of** do estoque (o snapshot regerado meses depois continua fiel ao período). KPIs com Δ vs período anterior. **Sem export CSV** nas páginas de relatório (fica a impressão limpa + copiar texto). Contrato: `docs/PLANO-RELATORIOS-V2.md`.
> - **Fora do escopo (segue na F5):** kits de lote salvos · alertas por e-mail · HTML autocontido · dark mode · estoque mínimo por item · integração checklist-devolução ↔ quantidade.
> - **Pronto quando:** o relatório cobre 100% do e-mail (equipamentos + acessórios + componentes + tabelas) com dados fictícios; falta/atrelados automáticos; snapshot v2 congela os 3 grupos e snapshots v1 antigos continuam abrindo; demo com 2–3 destinatários do e-mail já no formato v2 antes da F4.
>
> ### F4 — Carga inicial + go-live (4–6 sessões)
> - **Entrega:** scripts de carga única em `scripts/import/` (parse cp1252/`;` → normalização De→Para → **dry-run com relatório de inconsistências** → carga idempotente com guardas anti-acidente), ensaio completo com as planilhas reais no projeto de ensaio, go-live na produção com aprovação explícita e cutover. **Nenhuma tela nova** — o sistema não tem importação (decisão de 09/07/2026).
> - **Adicionado na F3B:** a carga inclui os **saldos iniciais de itens** a partir do export da planilha de gestão online (4ª fonte da carga única, com dry-run e conferência de contagens; plano B = lançamentos de `ajuste` manuais).
> - **Pronto quando:** números no sistema batem com as planilhas reais (1.179 ativos, 423 saídas, 291 devoluções, menos duplicatas tratadas) **e os saldos de itens batem com a planilha de gestão**; inconsistências revisadas pelo Johnny; planilhas marcadas como só-leitura; **e-mail semanal aposentado por completo** (equipamentos + acessórios + componentes); `grep importador src/` = zero.
>
> ### F5 — Refino (contínuo, priorizado pelo uso)
> Estoque mínimo por item (reorder point — candidato natural agora que os saldos existem) · alertas de pendência · resumo semanal automático por e-mail (opcional) · backup CSV agendado · upload dos termos assinados (Storage) · HTML autocontido do snapshot · kits de lote salvos · integração checklist-devolução ↔ quantidade · dark mode · testes E2E se fizer sentido.
>
> *Nota de 09/12/2026: F0 a F4 foram entregues. O "e-mails só `@wap.ind.br`" da F0 e o "entra como **operador**" são de julho: hoje os domínios de login são os da empresa (aba **Domínios**, em Administração › Usuários) e os cargos são os do `CLAUDE.md` ("Modelo de acesso"). O "senha → cookie assinado" da F3 foi substituído pela porta pública `/r/<slug>/relatorios`. "Nenhuma tela nova" e "`grep importador src/` = zero" na F4 envelheceram com o import de startup por filial. O backlog da F5 foi em parte entregue (kits, dark mode, estoque mínimo).*

## 5. Ordem de construção das telas

Era o plano de construção das fases F2–F3 e está **superado** pelo que existe. O mapa vivo de "quero mudar X → mexo em Y" é a [`ARQUITETURA.md`](./ARQUITETURA.md) §10.

> **Histórico (09/07/2026) — a ordem das telas de julho**
>
> 1. Lista de ativos (é a base de tudo e valida o data-table)
> 2. Ficha do ativo + linha do tempo
> 3. Nova movimentação (a tela mais importante — meta: registrar em ≤30s)
> 4. Home/dashboard (KPIs simples reaproveitando as views)
> 5. Relatório por filial ao vivo + geração do snapshot semanal (o produto para as filiais)
> 6. Administração (convites, filiais, motivos)
> 7. — (a F4 não cria telas: a carga inicial é via scripts, fora do app)

## 6. Definição de pronto

Vale para toda fase. É a regra 7 do `CLAUDE.md` mais a regra 8. O CI cobra a parte mecânica como checks obrigatórios da `main` (lint, testes, tipos, build, banco — e, pela suíte, `registry.test.ts` e `cobertura-changelog.test.ts`); o checklist, o resumo, a ata e a tag são autoverificação da fase.

**Gates do CI** (`.github/workflows/ci.yml`; os dois jobs são *required status checks*, cobrados pelo nome):

- `verificar`: `npm run lint`, `npm run test` (Vitest), checagem de tipo (`tsc --noEmit`), contraste WCAG 2.1 AA, `npm run build` e o gate de artefato das Server Actions.
- `banco-sem-docker`: sobe Postgres 17, aplica **todas** as migrations em ordem, confere que o `database.ts` conhece tudo o que o banco tem (`db:types:diff`), refaz a cadeia do zero num segundo banco (determinismo), roda os roteiros de `supabase/tests/` e o injetor de mutações (`db:test:mutations`) — incondicionais.

**O que a fase precisa mostrar ao terminar:**

1. `npm run lint` e `npm run build` limpos (regra 7), e `npm run test` verde.
2. Checklist da ordem **autoverificado item a item**, e resumo final com o checklist, as decisões registradas em `docs/DECISOES.md` e as pendências (regra 7).
3. Migration nova para qualquer mudança de banco, numerada, nunca editando uma já aplicada; `npm run db:lock` no mesmo commit (`supabase/migrations.lock.json`); nada aplicado "na mão" em produção. Operação destrutiva em produção só com backup e dry-run antes.
4. **Nenhum dado real** em código, seed, fixture, comentário ou screenshot (regra 2).
5. RLS verificada: `anon` sem sessão não lê nem escreve; a porta pública de relatórios (`/r/<slug>/relatorios`, cookie `wap_porta`) não abre rota de operação. Quem decide é o Postgres; a UI é a segunda linha.
6. Tela utilizável em notebook e em celular: a interface é responsiva (spec §2, `ESPECIFICACAO.md`, fora de escopo o app nativo; comportamento mobile do relatório na Emenda F16, §7).
7. **Versão** (regra 8): toda fase ganha entrada no `CHANGELOG.md` e versão MINOR, mesmo invisível ao usuário; entrega avulsa que entra no `CHANGELOG.md`, PATCH. Os três passos: bump no `package.json`, entrada nova no topo de `src/lib/versoes/registry.ts` (2 a 6 mudanças em linguagem de operador, sem nome de cliente) e tag anotada `v<versão>` publicada.

> **Histórico (09/07/2026) — a definição de pronto de julho, como foi escrita**
>
> - Build passa sem warning de TypeScript; lint limpo.
> - RLS verificada: anon sem sessão não lê nem escreve; cookie de visualização (a partir da F3) não abre rota de operação.
> - Tela funciona em notebook e celular (as filiais vão abrir no celular).
> - **Nenhum dado real** em código, seed, fixture ou screenshot no repositório.
> - Migration versionada para qualquer mudança de banco; nada aplicado "na mão" na produção.
> - Commit com mensagem descritiva; deploy de preview conferido na Vercel.
>
> *Nota de 09/12/2026: a lista acima a substitui. O "cookie de visualização (a partir da F3)" é de antes da porta pública; "deploy de preview conferido na Vercel" não é critério da regra 7.*

## 7. Riscos e 8. Checklist da F0

> **Histórico (09/07/2026) — os riscos e o checklist antes da F0, como foram escritos**
>
> ## 7. Riscos deste plano
>
> | Risco | Mitigação |
> |---|---|
> | Seed fictício não representar a sujeira real → carga quebrar no go-live | Ensaio geral na F4 com as 3 planilhas reais em projeto de teste (dry-run obrigatório); casos-limite reais (patrimônio N/A, duplicatas, typos) incluídos de propósito no seed |
> | Validar visual só no fim | Demo da F3 com dados fictícios para quem recebe o e-mail hoje, antes de investir na F4 |
> | Disponibilidade do Johnny (projeto nas horas vagas) | Fases curtas com pronto objetivo; qualquer fase concluída já se sustenta sozinha |
> | Perguntas da spec §13 travarem o início | Nenhuma trava a F0/F1: filiais são cadastro flexível e o seed é fictício. As respostas só são obrigatórias antes da F4 (convites e filiais reais) |
> | Projeto Supabase Free pausar (1 semana sem requisição) numa semana parada | Religar no painel leva segundos e nada se perde; a partir do go-live o uso é diário; se incomodar, ping semanal agendado entra na F5 |
> | Sistema rodando em contas pessoais (Vercel Pro do Johnny, Supabase no e-mail dele) | Risco de continuidade aceito em troca do custo zero; documentar acessos e definir plano B no checklist §8 (transferir projeto é suportado pelas duas plataformas) |
>
> ## 8. Checklist antes de começar a F0
>
> - [ ] Johnny valida este planejamento (e a spec v1.1)
> - [x] Ordens de serviço F0–F5 geradas em `docs/prompts/` + `CLAUDE.md` na raiz do repo (09/07/2026)
> - [ ] Responder as 7 perguntas da spec §13 (nenhuma trava a F0, mas a nº 1 — filiais — e a nº 3 — convites — precisam de resposta até a F4)
> - [x] Vercel: deploy na conta **Pro já paga do Johnny** (definido em 09/07 — o Hobby gratuito não permite uso comercial)
> - [ ] Supabase: criar os 2 projetos Free (produção + ensaio) em qual conta — e-mail pessoal do Johnny ou corporativo @wap.ind.br?
> - [ ] Repositório: GitHub pessoal ou organização da WAP?
> - [ ] Nome do sistema (working title: "Estoque TI WAP")
>
> Validado isto, a F0 começa: abrir o Claude Code no repositório e colar `docs/prompts/F0-fundacao.md` (o projeto Supabase de dev eu posso criar pela integração já conectada aqui, antes de você rodar a ordem).
>
> *Nota de 09/12/2026: os riscos eram os de antes do go-live (seed × sujeira real, validar visual só no fim, Supabase Free pausar, contas pessoais). O de continuidade em contas pessoais segue citado nos custos. O checklist F0 está resolvido na prática (o sistema existe); os itens abertos nunca foram fechados neste arquivo.*

## 9. Execução das fases com Claude Code

Continua assim, no essencial: **cada fase é uma ordem de serviço** executada pelo Claude Code em **modo autônomo** (decisão do Johnny, 09/07/2026; `CLAUDE.md`, "Modo de operação"), com decisões em `docs/DECISOES.md`, checklist autoverificado e resumo final. Uma ordem por sessão, nunca duas. As ordens ficam em `docs/prompts/` (hoje bem mais que F0–F5; o índice é `docs/prompts/README.md`) e o `CLAUDE.md` da raiz carrega as regras permanentes lidas em toda sessão. Operação destrutiva em produção é sempre precedida de backup, dry-run e conferência de contagens — autoproteção do agente, não pedido de autorização. Ordem desatualizada constrói errado: se o repositório mudar fora do fluxo, a ordem seguinte se atualiza antes de rodar.

> **Histórico (09/07/2026) — a §9 como foi escrita**
>
> Decisão de 09/07/2026: **cada fase é executada pelo Claude Code**, guiado por uma ordem de serviço extremamente detalhada — estilo engenheiro passando ordem para o pedreiro: o que ler antes, o que construir com caminhos exatos, o que é proibido, como provar que ficou pronto.
>
> **As peças:**
>
> - **`CLAUDE.md` (raiz do repo)** — as regras permanentes que o Claude Code lê automaticamente em toda sessão: stack travada, convenções, estrutura de pastas prescrita, "nunca dados reais", "custo zero", git. É o que garante consistência entre sessões independentes.
> - **`docs/prompts/F0…F5`** — uma ordem de serviço por fase, autocontida, no formato fixo: **0)** pré-requisitos verificáveis (se falhar → parar), **1)** objetivo, **2)** escopo proibido, **3)** tarefas numeradas com caminhos e comportamentos exatos, **4)** critérios de aceite que o *Johnny* confere, **5)** formato da entrega (branch, commits, resumo com checklist).
> - **`docs/prompts/README.md`** — o fluxo de uso passo a passo.
>
> **O ciclo de cada fase (modo AUTÔNOMO — decisão do Johnny, 09/07/2026):** colar a ordem no Claude Code → ele executa de ponta a ponta com **acesso total e sem pedir autorização** (decisões próprias registradas em `docs/DECISOES.md`; migrations, merge, deploy e produção por conta dele) → autoverifica o checklist da ordem → entrega o resumo e atualiza o README. O Johnny audita quando quiser, pelo rastro (resumo + DECISOES.md + git); nada fica bloqueado esperando por ele. Uma ordem por sessão, nunca duas.
>
> **Princípios embutidos em toda ordem:** proibido inventar escopo ("aproveitar e fazer"); proibido dado real em código e recurso pago; APIs de integração sempre conferidas na doc oficial atual (Context7) em vez de memória do modelo; `lint` + `build` limpos antes de encerrar; **operação destrutiva em produção sempre precedida de backup + dry-run + conferência de contagens** — autoproteção do agente, não pedido de autorização.
>
> **Manutenção das ordens:** se o repositório mudar fora do fluxo (ajuste manual, decisão nova), a ordem da fase seguinte deve ser atualizada ANTES de rodar — prompt desatualizado constrói errado. As ordens F2–F4 assumem a estrutura de pastas prescrita no CLAUDE.md; cada uma começa verificando os pré-requisitos justamente para pegar esse tipo de desvio.
