# Plano — preparação estrutural e virada multiempresa in-place

### Estoque TI WAP · v1.49.1 · 126 migrations (a última é a `0127`; a `0029` é um gap real) · fases **F45 → F73**

*Escrito em 04/09/2026. Cada fase abaixo vira uma ordem de serviço em `docs/prompts/`.*

**Como este plano foi produzido.** Auditoria de 8 dimensões (isolamento e RLS, performance, acoplamento a filial, camada de dados e tipos, componentes e forms, testes e CI, operação, motor de import), com cada achado **verificado adversarialmente contra o código** por um segundo revisor — 137 sobreviveram. Mais a colheita do repositório irmão `stefanini-ti-inventory-control` antes de aposentá-lo, um painel de três arquiteturas independentes (lente do isolamento, da entrega contínua, da estrutura de código) julgadas e sintetizadas, e uma passagem final de crítica de completude que procurou o que as três deixaram passar.

**Sobre os números.** Uma última passagem conferiu as afirmações estruturais deste documento contra o repositório e **corrigiu quatro**: as policies vivas são 54 (46 em `public` + 8 em `storage.objects`), não 73 — 73 é artefato de grep que conta comentários; o piso de leitura cobre **16** policies, não 13, porque a `0112` e a `0114` nasceram já com ele depois da `0070`; o corpo vivo de `importar_ativos_substituir` tem 394 linhas, não 430; e os modelos `.docx` são mais acoplados do que parecia — "WAP" está fixo nos sete, cabeçalho incluído. Onde um número aparece abaixo, ele foi lido do código, não estimado.

---

# § 0 — Diagnóstico honesto

O Estoque TI WAP é um bom sistema com uma tese arquitetural correta e provada: a movimentação é a fonte da verdade, o estado deriva por trigger, o histórico é imutável, e a regra crítica mora no Postgres. Treze meses, 44 fases, 126 migrations, 149 arquivos de teste e 24 roteiros SQL sustentam isso. A auditoria não encontrou um sistema mal feito — encontrou **um sistema corretamente construído para um único inquilino**, cujas decisões mais acertadas passam a ser exatamente as mais perigosas quando existir um segundo.

A aritmética que governa este plano:

| O que está torto | Medida verificada | O que custa na virada |
|---|---|---|
| "Filial" com significados fundidos | 275 arquivos não-teste citam filial; ~109 call-sites de leitura de tabela de negócio | Cada um decide, isolado, se ganha recorte de tenant — e decide num vocabulário ambíguo |
| Recorte *fail-open* | `filtros/filial.ts:15-17` declara `[] = SEM RECORTE`; 72 `p_filial is null` em RPC | O valor de FALHA é o valor de VAZAMENTO. Nenhuma linha precisa mudar para o default virar "tudo de todo mundo" |
| Tipo descartado na fronteira | 53 `as unknown as` + ~28 `as X[]` sobre `select`; 37 `.rpc(` sem porta única | `empresa_id` ausente do select vira `undefined`, e a comparação passa em silêncio |
| A função que apaga acervo só muda por reescrita | `importar_ativos_substituir`: 11 cópias integrais; o corpo vivo (`0094`) tem 394 linhas | Cada guarda nova é outra colagem de 19 KB à mão em dois bancos |
| Porta pública com service role | `acesso.ts:454` devolve `createAdminClient()`; senha sem escopo no banco **e** no tipo | Uma senha válida abre o relatório de qualquer empresa trocando o slug na URL |
| CI que não fecha nada | um workflow, sem *required checks*; `vercel.json` de 4 linhas | Toda trava deste plano vira documentação do vazamento depois que ele foi ao ar |
| Sem teste de componente | 0 `.test.tsx` em 273 `.tsx`; `nova-movimentacao-form` 1.465 linhas / 19 `useState` | A virada acrescenta seletor de empresa e marca a quase toda tela |
| Backup incompleto por construção | import e reset apagam os `.docx` de `termos`; nenhum dos dois backups os carrega | Restaurar devolve `termos_gerados` apontando para objetos que não existem |
| Os 7 modelos `.docx` estão cravados na WAP | **Os 5 de responsabilidade** trazem "FRESNOMAQ INDUSTRIA DE MÁQUINAS" (×3 cada) e o CNPJ 06.337.280/0001-04 como texto fixo; **os 2 de devolução** dizem "para a empresa WAP" em prosa; **todos os 7** têm "WAP" fixo, inclusive no cabeçalho ("Wap – WAAW by Alok"). Foro de São José dos Pinhais e logotipo idem. Nenhum tem tag `{empresa}`, `{cnpj}` ou `{foro}` | O cliente nº 2 emitiria, sem erro nenhum, um termo assinado dizendo que o funcionário **dele** recebeu equipamento da Fresnomaq — ou, nos dois de devolução, que devolveu "para a empresa WAP" |

E o achado que amarra tudo, e que nenhum documento interno tinha escrito:

> **"Filial" tem três significados hoje — escopo de escrita, atributo de exibição, chave de identidade. O quarto, RECORTE DE LEITURA, não tem nome porque hoje ele é universal (`papel_atual() is not null`: todo logado ativo lê tudo). É exatamente esse quarto que a virada cria, e ele vai nascer sem lugar para morar.**

Se ele nascer dentro de `src/lib/filtros/filial.ts` — o único arquivo onde "quem é você" hoje encontra "o que você vê", e cuja convenção declarada é `[] = sem recorte` —, `?empresa=todas` vira chave mestra, com layout perfeito e sem erro nenhum.

---

# § 1 — As decisões travadas (04/09/2026)

Oito decisões suas, que este plano assume e não revisita. Estão aqui para o executor de cada fase não precisar de contexto de conversa.

| # | Decisão | Consequência no plano |
|---|---|---|
| 1 | **Evoluir o WAP, não criar projeto novo.** O repositório irmão `stefanini-ti-inventory-control` ("Acervo") é aposentado; o que ele tem de bom foi colhido para cá | O plano é de refatoração sobre um sistema em produção, não de construção. O `PLANO-PRODUTO-MULTIEMPRESA.md` (14/08) e o `SYSTEM-DESIGN-ACERVO-2026-08-31.md` passam a valer como **catálogo de requisitos**, não como plano de execução — e ganham cabeçalho dizendo isso na F59 |
| 2 | **Migração in-place e aditiva.** `empresa_id` entra com default da WAP; produção nunca é recriada; cada fase é reversível | Nenhuma migration recria schema. Nenhum export/reimport. O `drop default` vem logo depois do `not null` — o default é a rede da migração, não do produto |
| 3 | **A WAP vira o tenant nº 1 no MESMO banco de produção** | O pior defeito possível é vazar 13 meses de dado real. É por isso que 17 fases de preparação vêm antes de qualquer `empresa_id` |
| 4 | **R$ 0 na preparação e na virada.** Serviço pago só quando houver cliente | As 28 fases são desenhadas para não precisar de dependência nova nem mensalidade. O único ponto com custo é o piloto (F73), isolado de propósito |
| 5 | **Sem prazo — prioridade é fazer certo** | Fases pequenas e verificáveis, com estado de repouso, em vez de poucas fases grandes |
| 6 | **Uma conta, vários vínculos: tabela `membros` com cargo POR EMPRESA** | `profiles.papel` (cargo global) migra para `membros.papel` **na fase que cria `membros`**, não depois. Isso é o que permite `@stefanini.com` ser admin na WAP e consulta num segundo cliente. Muda a forma de todos os predicados de autorização — ver §6/F62 |
| 7 | **Termos `.docx` adiados: o piloto opera sem emitir termo** | Não há fase de parametrização de modelo. Em compensação, entra uma **trava dura** (F67/F70): empresa que não seja a WAP tem a emissão de termo RECUSADA pelo banco, com mensagem própria. "Adiar" não pode significar "emitir errado em silêncio" |
| 8 | **Portão do CI fechado já na F45**, com PR por fase e bypass na sua conta | Aceita-se o custo de alguns minutos por fase. As ~30 travas anti-reincidência deste plano valem zero sem ele: hoje o job `banco` pode marcar ✗ e a Vercel publica igual |

---

# § 2 — A estratégia, em três parágrafos

**Primeiro: nada é feito sem portão.** O CI hoje não bloqueia deploy, e dois pushes seguidos na `main` cancelam o CI do primeiro — o commit intermediário é publicado sem validação nenhuma. Este plano deixa cerca de trinta travas anti-reincidência, e todas valem zero até esse portão fechar. Fechá-lo é configuração e YAML, custa uma tarde, e multiplica as 27 fases seguintes. Junto vem a trava de hash das migrations — porque a virada é uma fila de vinte migrations aditivas contra um banco cujo ledger sabidamente não bate com o repositório — e o injetor de mutações, que é a única ferramenta capaz de provar que um roteiro SQL consegue ficar vermelho. Um roteiro de isolamento tautológico é pior do que roteiro nenhum: ele dá sensação de rede.

**Segundo: a preparação só contém trabalho que se paga sozinho, mesmo que o multiempresa nunca aconteça.** Cada uma das dezessete fases de preparação ou conserta um defeito que já morde hoje (o desempate por uuid aleatório que já custou duas correções em produção; o import que recusa 100% das linhas de qualquer filial fora das cinco da WAP enquanto a tela de admin deixa criar uma sexta; o backup que promete o que não entrega), ou fecha uma categoria inteira de risco com uma condição dentro de uma função (as cinco RPCs de conta que decidem por cargo e nunca por pertencimento), ou é uma mudança de forma com comportamento idêntico cujo custo cresce de forma irreversível se ficar para depois (o fim do fail-open, a porta única de RPC, a decomposição da RPC de import). O que não passa nesse crivo — a régua de layout inteira, a decomposição dos formulários gigantes, a migração para react-hook-form — está fora, nomeado no §8.

**Terceiro: a virada é aditiva, em lotes pequenos, e a mudança perigosa é dividida em duas.** `empresa_id` entra com default, backfill onde couber, `not null`, `drop default`. E o predicado de tenant entra **em conjunção com o piso antigo** — logicamente inerte enquanto houver uma empresa —, de forma que "escrever o recorte" (F66, reversível, testável, sem janela) e "apagar o piso" (F72, uma linha por policy) sejam duas coisas. Isso converte a fase que a análise ingênua chama de ponto de não retorno numa fase pequena, ensaiada e revertível em segundos. A ordem interna da virada é **estrutura → integridade → policy → definer → porta pública → identidade → UI → revogação**, porque a camada de integridade (FK composta) **sobrevive à falha da camada de policy**: o banco recusa pendurar filho de uma empresa em pai de outra mesmo sem RLS, mesmo com bug de aplicação.

---

# § 3 — A espinha, e por que esta ordem

**As dependências que fixam a ordem, em linguagem de "o que destrava o que":**

- **F45 destrava tudo.** Sem *required check*, as ~30 travas deste plano informam, não reprovam.
- **F46 destrava a fila de migrations da virada.** Uma migration editada depois de aplicada é o erro mais caro possível numa fila de vinte.
- **F47 destrava F48.** Escrever quatro catálogos novos sem ter provado que roteiro SQL consegue ficar vermelho é escrever quatro documentos — e o repositório já tem 34 asserções do formato `if v_n = 0 then ✓` que passam sobre conjunto vazio.
- **F51 destrava F52 e F56.** Quatro guardas novas mais o vocabulário como dado, no método atual, são **cinco colagens de ~400 linhas à mão em dois bancos**. Decompor primeiro converte cinco riscos de transcrição em cinco diffs revisáveis.
- **F53 destrava F60.** `movimentacoes.ordem` é o cursor de que a paginação keyset precisa.
- **F57 destrava F58 e a virada inteira.** Ela cria o lugar onde o recorte de leitura vai morar e mata a convenção `[] = tudo`. É o único item cujo custo cresce de forma **irreversível** se ficar para depois: hoje é TypeScript com o compilador de rede; depois é a fronteira de autorização, em produção, com dois clientes.
- **F58 destrava F60.** Sem porta única de RPC, trocar a assinatura das `rel_*` é 37 pontos à mão.
- **F59 destrava F66.** A régua içada tem de estar ensaiada e travada por teste **antes** de alguém escrever a primeira policy com `empresa_id` — senão nasce `e_membro(empresa_id)`, que é o que o próprio `PLANO-PRODUTO-MULTIEMPRESA.md:71` propõe e que a migration `0107` do próprio repositório já provou custar 45%.
- **F62 é a fase mais pesada da virada**, porque a decisão 6 (cargo por empresa) faz `profiles.papel` migrar para `membros.papel` junto com a criação da raiz.
- **F65 destrava F66.** FK composta com backfill incompleto falha no `add constraint`; policy sobre coluna nula deixa passar linha invisível.
- **F66 destrava F72 e a esvazia.** Depois dela o predicado novo já está no ar, provado e medido; F72 só apaga o termo redundante.
- **F68 destrava o piloto** (os relatórios gerados pela porta; o ao vivo é a F68B). Enquanto o viewer rodar sob service role, uma senha válida abre o dado de qualquer empresa, e o único muro é o código das queries.

---

# § 4 — Regras comuns a TODAS as fases

Cada fase vira `docs/prompts/F<N>-<slug>-ultracode.md` e um relatório `docs/RELATORIO-F<N>.md`. Toda ordem herda o que segue, sem repetir:

1. **Modo autônomo** (`CLAUDE.md`): decide, implementa, aplica migration, abre PR, mergeia e deploya. Perguntar ao Johnny só por insumo físico.
2. **Estado de repouso obrigatório.** Ao fim de cada fase o sistema fica num estado terminal válido — sem dupla escrita, sem coluna esperando backfill, sem flag pendente, sem branch aberta. Cada ficha declara o que acontece se o projeto parar ali por dois meses.
3. **Escopo fora explícito.** O campo "Não entra" existe para impedir que a fase seguinte seja antecipada "já que estou aqui". O que aparecer fora do escopo vai para o backlog do relatório final.
4. **Trava antes da correção**, sempre que a trava puder nascer vermelha. Onde ela nasce verde (varreduras de catálogo), vem no mesmo commit.
5. **No-op primeiro.** Na virada, toda mudança de segurança entra em conjunção com o predicado antigo, logicamente inerte enquanto houver uma empresa.
6. **Fechamento:** `npm run lint`, `npm run build` e `npx tsc --noEmit` limpos; checklist autoverificado; ata em `docs/DECISOES.md`.
7. **Versionamento (regra permanente 8), sem exceção:** entrada no `CHANGELOG.md` ⇒ bump **MINOR** no `package.json` + entrada no topo de `src/lib/versoes/registry.ts` com 2 a 6 mudanças em linguagem de operador + tag anotada `v<versão>`. Fase invisível ao operador também ganha versão — muda só o texto ("as telas de operação passaram a responder em cerca de metade do tempo"), nunca o silêncio. Correção avulsa fora de fase = **PATCH**.
8. **Migration nunca se edita.** Alteração = migration nova (a última hoje é `0127_conversao_reservas.sql`).
9. **R$ 0.** Nenhuma das 28 fases precisa de dependência nova ou serviço pago — isso é requisito de desenho, não coincidência. O único ponto com custo é o piloto (F73), e ele está isolado.
10. **Reversão padrão:** fase só-código = `git revert` + redeploy; `create or replace` = reemitir o corpo anterior; `add column … default` = `drop column` enquanto nada escreve; `set not null` = `alter column drop not null`. **Toda fase que toca banco declara a ORDEM de rollback** — que é o inverso da ordem de apply, e o `RUNBOOK-BANCO.md:31` só documenta a de apply.


---

# § 5 — PARTE I: PREPARAÇÃO (F45 → F61)

## Bloco A — O portão e as provas

---

### F45 — O portão fecha, e o teste de componente ganha piso

**Objetivo.** Fazer o CI poder REPROVAR um deploy, fazer os roteiros SQL rodarem na máquina antes do push, e criar a única infraestrutura de teste que falta — render de componente — sem dependência nova.

**Entra.**

- *Branch protection* na `main` com `verificar` e `banco` como *required status checks*. **Consequência mecânica, aceita na decisão 8 e escrita na ata:** *required check* sem *require pull request* torna push direto impossível na prática, então as 28 fases seguintes passam a ser PR com espera do job `banco`. O Johnny mantém bypass na conta, e usá-lo é ato consciente.
- Desligar `cancel-in-progress` para `push: branches: [main]`, mantendo para PR — hoje dois pushes seguidos cancelam o CI do primeiro e o commit intermediário é publicado sem validação nenhuma.
- Passo `npm run verificar:actions` no job `verificar` + script no `package.json`. É o gate de artefato que existe por causa das 20 horas de indisponibilidade da F13 e que **não roda no CI nem é script npm**.
- `scripts/db/rodar-roteiros.sh`, extraído do loop de `ci.yml` e **chamado pelo CI e pelo desenvolvedor** (`npm run db:test`, `npm run db:test:um <arquivo>`), para que local e CI não possam divergir.
- **Honestidade dos roteiros:** todo roteiro termina com `raise notice 'FIM <nome>: % asserções, % falhas'`; o CI falha se a linha `FIM` não aparecer (roteiro que aborta cedo hoje passa verde) e passa a contar `NOTICE:.*✗` como falha. Os 13 roteiros sem contador ganham `v_ok`/`v_falhas`.
- `supabase/tests/_asserts.sql` com `pg_temp.assert_zero_de(rotulo, ruins, universo)`, que **recusa universo vazio**. Carregado **antes** do `begin` de cada roteiro (dentro da transação some no rollback); o loop do CI passa a pular `_*.sql`.
- **Piso de teste de componente, grau 1:** `vitest.config.mts` migra para `test.projects` — `puro` (o de hoje) e `componentes` (`include: src/**/*.test.tsx`). Render por `renderToStaticMarkup` de `react-dom/server`, **que já é dependência**. Escopo enumerado: componentes sem efeito e sem `next/navigation` — `Aviso`, `EstadoVazio`, `CartaoDeMetrica`, `Marca`, `QuadroDeTabela`, `ConfirmacaoDigitada`, badges. Três testes-semente: papel ARIA por variante do `Aviso`; `aria-describedby` do `ConfirmacaoDigitada` apontando para id existente; `<h1>` no `Pagina`.
- `.gitattributes` com `* text=auto eol=lf` e o motivo escrito.

**Não entra.** jsdom, `@testing-library/*`, `@vitejs/plugin-react` (dependência nova — vira proposta escrita ao Johnny como grau 2, depois do piloto). Nenhum teste de componente com interação. Nenhuma refatoração.

**Entregas.** `.github/workflows/ci.yml`, `scripts/db/rodar-roteiros.sh`, `supabase/tests/_asserts.sql`, `vitest.config.mts`, 3 `.test.tsx`, `.gitattributes`, `src/lib/ci-passos.test.ts`.

**Pronto quando.** Um commit que quebre um roteiro SQL **não chega em produção**; `npm run db:test` roda na máquina do Johnny; `npm run test` executa pelo menos um `.test.tsx`; `verificar:actions` aparece no log do CI.

**Trava.** `src/lib/ci-passos.test.ts` — lê o YAML como texto e afirma que os passos existem e que os scripts estão no `package.json` (é assim que esse tipo de gate morre: alguém o remove para o CI ficar mais rápido). Mais a asserção de que todo `*.test.ts?(x)` do repositório está coberto por um projeto do Vitest — hoje `scripts/env-guard.ts`, `scripts/design/` e `scripts/termos/` estão fora do runner: teste escrito ali nunca roda e ninguém fica sabendo.

**Dependências.** Nenhuma. É a raiz.

**Risco.** O *required check* é configuração **fora** do repositório, e nenhuma trava interna impede que alguém a desligue no painel. Fica dito assim, sem fingir que o teste cobre: registre a decisão com data no `README.md` e no `DECISOES.md`.

**Reversão.** Painel do GitHub + `git revert`. Não toca produção.

**Repouso.** Perfeito. O sistema fica com um CI que fecha e um rig de teste que ninguém é obrigado a usar.

---

### F46 — A trava de hash das migrations e o CI de banco sem Docker

**Objetivo.** Tornar "migration aplicada nunca se edita" uma defesa executável, e deixar o job `banco` rápido e legível — **sem criar um caminho novo de apply em produção e sem dependência nova**.

**A correção de rota que esta fase carrega.** A leitura ingênua desta dívida diz "trocar `supabase db push` por um aplicador próprio". Isso está errado por três motivos verificados no repositório: (a) `db push` **já é proibido por escrito** (`RUNBOOK-BANCO.md:122`) e a CLI local aponta para o ensaio, nunca para produção — não há ferramenta insegura para trocar; (b) o ledger é furado porque **o MCP grava timestamps de 14 dígitos** no ato do apply enquanto os arquivos usam prefixo sequencial, e um aplicador novo com hash não conserta isso, só cria um quarto esquema de identificação ao lado dos três que já existem; (c) `pg` **não está no `package.json`** — nem `pg`, nem `postgres`, nem a CLI `supabase` (que é global). Um aplicador que fale com o Postgres é dependência nova, e a decisão 4 a proíbe na preparação.

**Entra.**

- **`supabase/migrations.lock.json`** — mapa `arquivo → sha256 do conteúdo normalizado` (`\r\n` → `\n`, senão o Windows acusa deriva a cada clone), versionado no repositório. `src/lib/validators/migrations-lock.test.ts` recalcula os hashes e **falha se um arquivo já travado mudou um byte**; arquivo novo é aceito e o executor regrava o lock no mesmo commit. Zero dependência, roda no Vitest que já existe, e é a peça que de fato faz a regra permanente 6 virar defesa executável.
- **`supabase/ci/bootstrap-auth.sql` e `supabase/ci/bootstrap-storage.sql`** — o recorte mínimo dos schemas `auth`/`storage`, dos roles `anon`/`authenticated`/`service_role` e dos *default privileges* de que as migrations e os roteiros dependem, declarado à vista e versionado em vez de escondido numa imagem de terceiro.
- **Job `banco` reescrito** para `services: postgres:<major de produção>` → bootstrap → aplicar as migrations em ordem por `psql` (já disponível no runner, sem pacote npm) → **aplicar de novo, provando idempotência** → `db:test`. Sai o `supabase start` (Docker, lento).
- **O job antigo fica em paralelo** até o novo estar verde em três pushes seguidos. Removê-lo é entrega avulsa PATCH, não fase.
- **A dívida A fica registrada como aberta, não como paga.** Ata em `DECISOES.md` dizendo com todas as letras: o caminho de apply de produção continua sendo o MCP + sonda de efeito por `pg_get_functiondef`; o que esta fase entrega é *o CI sem Docker* e *a impossibilidade de editar migration aplicada*. Se um dia o Johnny quiser abandonar o MCP como caminho de apply, isso é ADR próprio e exige aprovação de `pg` como dependência.
- Apagar o campo "ledger em dia" do `/dev` — é uma comparação que não pode dar falso, e o `RUNBOOK-BANCO.md:120-130` já escreveu que o controle que funciona é a sonda de efeito.

**Não entra.** Aplicador com conexão direta ao Postgres de produção. Renomear as 126 migrations para o padrão timestamp. Qualquer mudança de schema.

**Entregas.** `supabase/migrations.lock.json`, `src/lib/validators/migrations-lock.test.ts`, `supabase/ci/bootstrap-*.sql`, `.github/workflows/ci.yml`, `docs/RUNBOOK-BANCO.md`, `src/lib/queries/dev.ts`, `src/components/dev/diagnostico-painel.tsx`.

**Pronto quando.** O job `banco` aplica as 126 migrations do zero sem Docker do Supabase; aplicar duas vezes é no-op; editar um byte de migration antiga derruba o CI com a mensagem certa.

**Trava.** O `migrations.lock.json` + o teste.

**Dependências.** F45.

**Risco (o maior do bloco).** O `supabase start` de hoje entrega `auth.users`, `storage.objects` e os roles de graça, e 7 dos 24 roteiros usam `set local role authenticated`. Bootstrap incompleto quebra o job inteiro. **Mitigação:** conferir o major de produção primeiro e aplicar as 126 migrations nesse major localmente **antes** de ligar o job; o job antigo em paralelo; se falhar, a fase entrega só a trava de hash e o bootstrap vira backlog nomeado.

**Reversão.** `git revert`. Não toca produção nem dado.

---

### F47 — O injetor de mutações e o gate de deriva

**Objetivo.** Provar que os roteiros SQL conseguem ficar vermelhos, e fazer o CI descobrir sozinho quando `database.ts` ou o schema de produção derivaram do repositório.

**Entra.**

- **`scripts/db/run-mutation-tests.mjs`.** Execução de controle primeiro (sem mutação, tudo verde — sem ela, um roteiro já vermelho faria tudo "ser detectado"). Cada mutação declara `derruba: ['<cenário>']` e o injetor exige **o cenário certo**, não "deu ✗ em algum lugar". Lote inicial de 20 a 30 quebras, concentradas onde a virada vai depender: `papeis_rls.sql`, `seguranca_catalogo.sql`, `cargo_dev.sql`, `dev_destrutivo.sql`, `import_substituir.sql`, `conflito_filiais.sql` — com pelo menos uma do tipo **"a guarda confere o papel e esquece o escopo"**, que é a quebra cross-tenant clássica. O helper `corpoVigente(assinatura)` (resolve o corpo vivo varrendo as migrations da maior para a menor) é reusado pela F51 e é o antídoto parcial da dívida X. `npm run db:test:mutations`, no `push` da `main` e em PR marcado.
- **Gate de tipos por CONJUNTO, não `diff -u`.** Gerar com `supabase gen types typescript --local` e comparar extraindo de cada lado o conjunto (tabela, coluna) de `Row`/`Insert` e os nomes de `Functions`, falhando só quando o repositório **não contém** o que o banco tem. O `diff` estrito é frágil por três motivos verificados: `PostgrestVersion` vem do servidor; o arquivo já foi editado cirurgicamente à mão de propósito (`DECISOES.md:448`, para preservar hand-fixes de nulabilidade que a CLI regride); e produção tem objeto que nenhuma migration cria. Um passo de CI que falha por motivo legítimo é desabilitado na terceira vez.
- **O destino de `_bkp_relatorios_gerados_f6a`**, decidido e registrado: ela existe em produção (linha 17 de `database.ts`), nenhuma migration a cria, não tem RLS, e `seguranca_catalogo.sql:73` a exclui de propósito por `left(relname,1) <> '_'`. **Adotar:** migration com `enable row level security` + policy `e_dev()`, trazendo-a para o versionamento sem apagar snapshot. E **remover o filtro por prefixo do roteiro** — a isenção não tem motivo escrito e é a categoria por onde qualquer backup futuro escapa.
- Ordem interna obrigatória: adotar a `_bkp_` → gerar tipos → ligar o gate. (Senão o gate nasce vermelho por causa dela.)

**Não entra.** A "impressão do schema" por fingerprint de classe — é um terceiro mecanismo para o mesmo fato que o gate de tipos e a trava de hash já cobrem. Inverter a fonte dos tipos (comitar o gerado do banco local revoga decisão registrada — se for o caminho, é ata própria).

**Entregas.** `scripts/db/run-mutation-tests.mjs`, `scripts/db/diff-tipos.mjs`, migration `0128` (adoção da `_bkp_`), `.github/workflows/ci.yml`, `supabase/tests/seguranca_catalogo.sql`.

**Pronto quando.** As mutações são todas detectadas pelo cenário nomeado; desligar uma asserção de `papeis_rls.sql` faz o injetor acusar a mutação correspondente como não-detectada; acrescentar coluna sem rodar `db:types` derruba o CI.

**Trava.** O injetor; o gate de tipos; `seguranca_catalogo.sql` sem exclusão por prefixo.

**Dependências.** F46.

**Risco.** Baixo. O cuidado é o injetor virar teatro: exigir o cenário nomeado, e não "algum ✗", é o que impede isso.

**Reversão.** `git revert`; `alter table … disable row level security`.

---

### F48 — Os catálogos de segurança

**Objetivo.** Enumerar, por catálogo do Postgres e não por lista nomeada, as quatro superfícies que hoje ninguém enumera: as **54 policies vivas** (46 em `public` + 8 em `storage.objects`), as ~37 funções `security definer`, as policies de Storage e a publication de Realtime.

**Entra.**

- **`supabase/tests/catalogo_policies.sql`.** Lê `pg_policies` e afirma: toda tabela de negócio tem policy de SELECT; nenhuma é `using (true)`; o piso `papel_atual() is not null` está exatamente onde deve estar hoje (comparação `ilike '%papel_atual%'`, porque `pg_policies.qual` normaliza a expressão). `senhas_acesso` classificada como tabela de **negócio**, não infra — a virada precisa dela lá.
- **`supabase/tests/catalogo_secdef.sql`.** Tabela-verdade das `security definer` vigentes: função nova não classificada **reprova**. Asserções que já valem hoje: `search_path` travado em todas; nenhuma executável por `anon`. Exceção nominal para `valida_lancamento_item`, que é INVOKER de propósito e cujo motivo o `seguranca_catalogo.sql:16-23` já explica — sem repetir essa exceção, a trava nova vira ✗ permanente e alguém a desliga. **Nota de calibragem para o executor:** o hardening de grants é *melhor* do que parece — são 107 `revoke all on function` (não 5), 77 citando `anon` explicitamente. O que falta não é revogar; é **ser obrigado a revogar**.
- Asserção de **publication** varrendo `pg_publication_tables`. O Realtime é a única superfície de leitura que não aparece em inventário nenhum — nem no tripwire do viewer, nem em `papeis_rls.sql`.
- Asserção de **Storage**: nenhuma policy de `storage.objects` cujo `using` decida só por `bucket_id`. Hoje não existe uma única asserção sobre Storage no repositório.
- **Esqueleto de `supabase/tests/isolamento_tenant.sql`** — só as partes que valem com uma empresa: o bloco de grants espelhado de `papeis_rls.sql:90-127` (sem ele, no Postgres do CI `authenticated` não tem GRANT e "vi zero linhas" é `permission denied` disfarçado — o roteiro mentindo onde não pode); a **convenção de honestidade** (fixtures contadas como `postgres` **antes** de qualquer "viu zero"; toda recusa provada duas vezes — a operação falha E, de volta como `postgres`, o dado original continua intacto; FK composta provada com o par simétrico, porque "recusou" sem o par pode estar recusando por outro motivo); e as varreduras schema-wide (nenhuma tabela de `public` sem RLS, sem exceção por prefixo; nenhuma view sem `security_invoker`; nenhuma linha com a chave de recorte nula). Os cenários A↔B nascem na F62.
- Regra escrita em `docs/MATRIZ-REGRAS.md`: **`force row level security` continua proibido**, com o `42P17` esperado ao lado. Em `profiles` derruba o sistema com erro em toda leitura para todo mundo ao mesmo tempo (`papel_atual()` lê `profiles`, a policy de `profiles` chama `papel_atual()`, e o ciclo só não fecha porque a função roda como dono); em `ativos`, `pendencias_item` e `movimentacoes` quebra `aplicar_movimentacao` e o trigger da `0051`, que escrevem fora de policy contando com o bypass do dono — a mesma seção da `0070` documenta as duas coisas, uma quatro linhas abaixo da outra.

**Não entra.** Nenhuma correção de policy ou função. Esta fase só **enumera** e **congela a linha de base**.

**Entregas.** `supabase/tests/{catalogo_policies,catalogo_secdef,isolamento_tenant}.sql`, `seguranca_catalogo.sql` estendido, `docs/MATRIZ-REGRAS.md`.

**Pronto quando.** Os quatro catálogos passam verdes contra o estado atual; acrescentar uma tabela sem RLS, uma view sem `security_invoker`, uma policy `using (true)` ou uma `security definer` não classificada derruba o CI.

**Trava.** Os próprios catálogos — derivados, não listas.

**Dependências.** F47 (o injetor prova que essas asserções conseguem falhar).

**Risco.** Baixo. O único cuidado é o `catalogo_secdef` nascer vermelho por uma exceção legítima não declarada — por isso a exceção nominal com motivo escrito é requisito, não opção.

**Reversão.** `git revert`.


---

## Bloco B — As fronteiras nomeadas e as fechaduras no-op

---

### F49 — A fronteira do servidor

**Objetivo.** Fechar a fronteira HTTP e a fronteira RSC — as duas camadas onde o `CLAUDE.md` afirma "a UI é a segunda linha" e onde hoje não há primeira.

**Entra.**

- **`import 'server-only'` em `src/lib/queries/**`** — hoje só 5 de 28 módulos têm, e **os 7 de `queries/relatorios/` estão 100% sem**, que são justamente os servidos ao visualizador com service role. `prefixo-busca.ts` tem a parte pura extraída antes (o teste o importa direto); os três testes que importam módulos de query usam `vi.mock('server-only', () => ({}))`, receita já usada em `scrypt-senha.test.ts`.
- **Guarda em toda Server Action exportada.** Nove leituras não têm nenhuma — `buscarAtivosParaMovimentacao`, `resolverPatrimoniosParaLote`, `buscarColaboradoresDoCampo`, `buscarSugestoesSetores`, `buscarPossiveisDuplicatasDoDia`, `buscarResumoDeAtivosPorIds` (`actions/movimentacoes.ts`), `buscarSugestoesMarca`/`Modelo`/`Fornecedor` (`actions/compras.ts`) — enquanto `buscarAtivosRecentesDoOperador`, no mesmo arquivo, chama `exigirPapel(supabase,'consulta')`. Acrescentar a mesma guarda, e teto em `buscarResumoDeAtivosPorIds` (reusar `MAX_LOTE_COMPRA`). **Ganho imediato com uma empresa:** perfil desativado com cookie vivo deixa de enumerar patrimônio e nomes de pessoas.
- **A paleta de comandos entra nesta fase, e é o call-site mais quente das nove.** `paleta-comandos.tsx:42` importa `buscarAtivosParaMovimentacao` e busca com debounce a cada tecla, em toda tela, para todo logado; a linha 523 mostra `{r.filial_nome}` no resultado — é um oráculo de busca de acervo que devolve o nome da filial dona. Ela também é uma **superfície de autorização de UI paralela ao `sidebar-nav`** (`soAdmin`, `soDev`, `podeEscrever` nas linhas 72-76, 399 e 408), e o `podeLer` criado na F50 precisa alcançá-la. Medir aqui, não só nas telas.
- **`src/lib/supabase/superficie-admin.test.ts`** — enumera os ~30 call-sites de `createAdminClient()` em 11 arquivos e exige que cada arquivo esteja numa lista **com motivo escrito e a guarda que o protege**. Na virada, essa lista é a agenda do recorte fora da RLS.
- Cabeçalho em `src/lib/queries/admin.ts` no tom do de `fronteira-viewer.test.ts`, declarando que este é o **segundo módulo sem RLS** — ele lê com service role em nove funções e **enumera o projeto Auth inteiro** (`listUsers`, até 10 mil contas), e o que ele lê são pessoas, não inventário.

**Não entra.** Recorte de filial nas queries (é F57). Mudar o que as queries fazem.

**Entregas.** 23 arquivos de `queries/` com `server-only`, 9 actions com guarda, `src/lib/queries/prefixo-busca.ts`, `paleta-comandos.tsx`, `src/lib/actions/guardas-de-action.test.ts`, `src/lib/supabase/superficie-admin.test.ts`, `src/lib/queries/servidor-apenas.test.ts`.

**Pronto quando.** O teste de guardas reprova ao remover qualquer uma das nove; a suíte passa com `server-only` nos 23; nada mudou de comportamento (smoke igual); a paleta continua respondendo dentro do orçamento medido.

**Trava.** `guardas-de-action.test.ts` varre todo módulo `'use server'`, extrai `export async function` e exige uma das cinco guardas de `src/lib/auth/acesso.ts` **ou** presença em `SEM_GUARDA: Record<'arquivo::função', motivo>` — os 4 exports de `actions/auth.ts` entram nomeados (públicos por desenho), e as nove nascem corrigidas, não isentas. Mais o teste que reprova import de VALOR de `@/lib/queries/*` em módulo cliente, e a catraca "todo módulo de `lib/queries` declara `server-only`" que só encolhe.

**Dependências.** F45.

**Risco.** `exigirPapel` faz uma ida ao banco por chamada, e três das nove são chamadas com **debounce por tecla** no combobox e na paleta. Medir com `scripts/perf/medir.mjs` antes/depois; se doer, resolver a sessão uma vez por request com `cache()` (padrão já usado em `acesso.ts:165`).

**Reversão.** `git revert`.

---

### F50 — A fronteira da leitura

**Objetivo.** Consertar os tripwires que já estão furados, dar escopo ao canal de tempo real, e criar — trivialmente hoje — os dois lugares onde o recorte de tenant vai encostar na UI.

**Entra.**

- **Tripwire do viewer invertido para allow-list, com superfície DERIVADA.** Hoje é deny-list de três nomes sobre `readdirSync` de uma pasta mais dois arquivos declarados à mão, e **já está desatualizado**: a F39 pôs `queries/tipos-item.ts` na superfície do viewer (aceita client resolvido, dois call-sites com `acesso.client` em `relatorios/[filial]/page.tsx:131` e `gerados/[id]/page.tsx:57`) e ninguém o declarou. Correção em três peças: (1) `tipos-item.ts` entra hoje; (2) superfície derivada da **assinatura** — toda função de `src/lib/queries/**` que aceite `client?: SupabaseClient<Database>` tem de estar declarada, mais recusa de atribuição de `acesso.client` a variável; (3) lista **branca** de tabelas em `.from(` **e de RPCs em `.rpc(`** — deny-list não cobre tabela que ainda não nasceu, e a virada cria `empresas`. Caso de sanidade obrigatório: `expect(superficie).toContain('queries/tipos-item.ts')`.
- **`confinamento-viewer.test.ts` com superfície derivada do grafo de imports**, não por pasta, e `SUPERFICIE_MINIMA` como catraca que só sobe. É pré-requisito de F61, que leva componentes de `layout/` para dentro das telas de relatório.
- **`queries/relatorios/comum.ts:14-24` para de engolir o erro.** Hoje `const { data } = await …maybeSingle()` sobre `.eq('slug', slug)` descarta o `error`; quando `filiais.slug` deixar de ser único global, o PGRST116 vira `notFound()` silencioso em TODA rota de relatório, para operador e para viewer, sem log. Uma linha separa "quebrou" de "quebrou em silêncio". Mais a varredura de `const { data } = await` em `src/lib/queries/**` com a lista de infratores atuais congelada.
- **Realtime com escopo.** `realtime-refresh.tsx:49-54` assina INSERT de `movimentacoes`, `lancamentos_item` e `anotacoes` **sem filtro nenhum**, em canal de nome literal. Acrescentar `filter:` com o valor que hoje não recorta nada, nome de canal parametrizado por `chaveDoEscopo` (a mesma função que a F61 usa para as chaves de storage), e ata registrando que **o Realtime não passa por `lib/queries` e portanto não herda nenhum recorte que a virada ponha lá**. Bônus imediato: `ViewerAutoRefresh` para de refrescar aba oculta (`document.visibilityState`) e coalesce rajadas — hoje a rota mais cara do sistema roda a cada 60 s numa aba esquecida, e cada escrita de qualquer usuário dispara `router.refresh()` em toda aba aberta.
- **`podeLer(p)` em `src/components/layout/permissoes.ts`** — o módulo só responde "pode escrever?". `return p !== null` é trivial hoje, nasce com consumidores reais (os pontos que hoje perguntam "existe operador?", **inclusive a paleta de comandos**) e é o ponto onde a revogação do piso vai encostar. Trava: nenhum componente deriva autorização de `filiais.length` ou `filiais[0]`.
- **Cabeçalho e trava em `use-filtros-tabela.ts`** — `filial` já é um `CampoFiltro` resolvido no CLIENTE, e ali está o precedente pronto para alguém acrescentar `empresa` e transformar recorte de tenant em `Array.filter` no navegador de quem não devia ter recebido as linhas. Escrever em prosa que o hook filtra o que **já chegou** — recorte de leitura voluntária, nunca de autorização — e `it('CampoFiltro não conhece a empresa')` lendo o arquivo como texto.
- **`public.pode_ler_arquivo_termo(name)`**, espelhando `pode_escrever_arquivo_termo`, mas com a regra de leitura de hoje (todo logado ativo). A policy de SELECT do bucket `termos` — hoje literalmente `bucket_id = 'termos'` e nada mais — passa a chamá-la. **Zero mudança de comportamento; cria o LUGAR onde o tenant entra sem mover um único objeto.** Sem `coalesce(…, true)`: esse fallback existe na policy de escrita por causa da janela upload→insert; numa policy de leitura seria o furo de volta.

**Não entra.** Mover objetos do bucket. Prefixo de tenant no caminho dos termos (é F67 — e a decisão registrada aqui é que a leitura será fechada **pelo join com `termos_gerados`**, não pelo caminho, justamente para não migrar arquivo com dado pessoal).

**Entregas.** `fronteira-viewer.test.ts` reescrito, `confinamento-viewer.test.ts` derivado, `queries/relatorios/comum.ts`, `realtime-refresh.tsx`, `viewer-auto-refresh.tsx`, `permissoes.ts` + teste, `use-filtros-tabela.test.ts`, migration `0129`, `supabase/tests/storage_termo.sql`.

**Pronto quando.** O tripwire reprova ao acrescentar query a tabela fora da allow-list; slug ambíguo lança em vez de 404; o canal só acorda com o que a tela mostra; o bucket `termos` continua legível exatamente para quem lia antes.

**Trava.** As seis listadas.

**Dependências.** F49.

**Risco.** Baixo, com ganho de custo imediato no Realtime.

**Reversão.** `git revert` + `alter policy` de volta.

---

### F51 — A decomposição da RPC de import

**Objetivo.** Transformar `importar_ativos_substituir` (394 linhas de corpo vivo na `0094`, 11 cópias integrais) numa orquestradora fina sobre 7 auxiliares nomeadas, **antes** que qualquer guarda nova ou que a virada acrescente `empresa_id` a cada insert e a cada delete dela.

**Por que ela vem ANTES das guardas.** Medido: as 11 cópias somam de 392 a 648 linhas cada; o corpo vivo na `0094` tem 430. Uma guarda de quatro linhas custa reemitir 430. Acrescentar guardas primeiro produz a cópia nº 12 — e depois a decomposição tem de reescrever essa cópia inteira de novo. É a inversão que o próprio diagnóstico da dívida X identifica como o erro central.

**Entra.**

- Extrair, a partir do mapa de blocos da `0094`: `import_validar_plano`, `import_revalidar_contagens`, `import_apagar_acervo_filial` (**a única função do sistema que conterá `delete from public.ativos`**), `import_criar_ativos`, `import_lancar_movimentacoes`, `import_contar_conflitos`, `import_gravar_trilha`.
- **A janela `estoque.dev_destrutivo` fica na função de TOPO**, não no auxiliar; o auxiliar só faz os DELETEs. Motivo: hoje existem exatamente duas portas para abrir essa janela (as RPCs da Zona destrutiva e a de import — é o que a `0080`/`0081` amarram), e criar uma terceira aumenta a superfície que `dev_destrutivo.sql` e `seguranca_catalogo.sql` precisam vigiar.
- `revoke all on function … from public, anon, authenticated, service_role` em **todas** as auxiliares. A palavra `authenticated` é a que muda o resultado: sem ela a superfície de RPC **cresce** em vez de encolher.
- A assinatura da orquestradora fica **byte a byte** igual — preserva `actions/importar.ts:423`, os grants e o cache do PostgREST, dispensando `notify pgrst`.
- Limpar o resíduo vivo: `0094:200` tem `if p_contagens is not null and jsonb_typeof(p_contagens) = 'object' then`, sempre verdadeiro desde que o `raise` de `:195` virou obrigatório (dívida N, hoje em 5 cópias).
- Extensão da mesma disciplina ao par `status_apos_movimentacao` × `rel_estoque_asof`: são espelhos, recriados sempre juntos, e a assimetria entre as duas listas de tipos **já foi bug**. Extrair `tipos_que_zeram_detentor()` mata a classe.
- Prova de equivalência: `import_substituir.sql` roda antes e depois, com uma seção 0 nova exercitando cada auxiliar isoladamente; md5 normalizado do corpo antigo registrado na ata (método do `RUNBOOK-BANCO.md:653`); mutação nova no injetor por auxiliar.

**Não entra.** Nenhuma guarda nova, nenhuma mudança de comportamento, nenhuma mudança de assinatura. Refatoração pura, provada por roteiro.

**Entregas.** Migration `0130`, `supabase/tests/import_substituir.sql` estendido, mutações no injetor, `src/lib/import/import-uma-porta.test.ts`.

**Pronto quando.** O roteiro dá o mesmo resultado antes e depois, cenário a cenário; o md5 e a lista de seções batem; o smoke do import contra o ensaio com CSV 100% fictício produz o mesmo resultado.

**Trava.** `delete from public.ativos` só pode aparecer no corpo de **uma** função, e a orquestradora referencia os sete auxiliares nomeados e não contém a string. Transforma "a função destrutiva é uma só" de intenção em invariante conferida a cada `npm run test`. (Asserção sobre estrutura, não sobre contagem de bytes — comentário novo derrubaria um teto de `length(pg_get_functiondef(...))`.)

**Dependências.** F46 (`db:test` local — iterar numa RPC de 394 linhas a um push por vez é inviável), F47 (injetor), F48 (o `catalogo_secdef` acusa as auxiliares como classificadas).

**Risco.** O maior risco técnico da preparação: reescrita de 394 linhas de SQL na função que apaga acervo. **Mitigação:** roteiro antes/depois no Postgres real do CI; uma mutação por auxiliar; ensaio contra o projeto de ensaio antes do apply em produção (a regra do runbook que já foi quebrada uma vez, na F36).

**Reversão.** `create or replace` da definição monolítica da `0094`, que está no git. Não toca dado.

---

### F52 — As guardas de escopo no-op

**Objetivo.** Pôr, dentro do Postgres, as guardas de pertencimento que hoje não existem e que na virada seriam a única coisa entre um admin e o dado do vizinho — todas escritas de forma que **não mudam nada com uma empresa**.

**Entra (uma migration de prólogo).**

1. **`exigir_gestao_de` ganha escopo.** As CINCO RPCs de gestão de conta (`definir_papel_usuario`, `definir_status_usuario`, `definir_vinculos_usuario`, `apagar_usuario`, `encerrar_sessoes_usuario`, da `0074`) decidem por cargo de quem chama e por propriedades do alvo — **nunca por pertencimento**. Todas passam por essa função: `if not public.mesmo_escopo_de_gestao(p_alvo) then raise exception 'Este usuário não pertence à sua organização.' using errcode = '42501'; end if;`, com `mesmo_escopo_de_gestao` devolvendo `true` hoje. **Uma condição protege as cinco.** É o item de melhor retorno de todo o dossiê: sem ele, um admin de qualquer empresa rebaixa, desativa, revincula e expulsa contas de qualquer outra, e a trilha registra o ato sem impedi-lo.
2. **`existe_outro_admin_ativo` ganha o parâmetro de escopo** (hoje ignorado). A trava "o sistema nunca fica sem administrador" hoje conta administradores **globalmente**. Decidir e escrever no roteiro **como a conta de plataforma entra nessa conta** — a recomendação é excluí-la do denominador; se ela ficar com escopo nulo, a comparação vira NULL e a RPC passa a recusar tudo, trocando um defeito silencioso por um travamento barulhento.
3. **`importar_ativos_substituir` ganha `pode_escrever_filial(v_filial)`**, logo após resolver a filial e **antes** do advisory lock. É a única das RPCs destrutivas que ficou de fora da varredura da `0064`, recebe a filial do payload e faz `delete from public.ativos where filial_id = v_filial` **sem teto** dentro da janela que desarma a `guarda_acervo`.
4. **`exigir_ativos_da_empresa(uuid[])`** extraída como função reusável e chamada por `apagar_ativos_conflito_filiais` — **depois** do `pg_advisory_xact_lock` e do lock em dois tempos da `0098` (a ordem dos locks ali já foi ajustada duas vezes por deadlock; ler `0098`/`0100` antes de mexer). Extrair em vez de inline porque a RPC é recriada em cadeia e a guarda inline se perde na próxima recriação.
5. **Backup do import conferido de verdade.** Hoje a guarda é `btrim(p_backup_path) <> ''` — um ritual de string, e o próprio `0083:141-156` escreveu isso por extenso e nunca voltou. `prefixo_backup_import(p_filial)` devolvendo `'import/filial-' || p_filial || '/'` (molde exato de `prefixo_backup_reset` e `prefixo_backup_conflito`); `importar.ts:395` passa a gravar por **id**, não por slug (que colide quando o slug deixar de ser único global, e com `upsert:false` faz o segundo import falhar por causa do primeiro); a RPC confere prefixo **e** existência do objeto em `storage.objects`.
6. **Confirmação digitada dentro da RPC.** Das três destrutivas, o import é a única cuja confirmação para na Server Action — e o comentário de `importar-wizard.tsx:272-278` diz isso com todas as letras. `p_confirmacao text default null` (com default: mantém `create or replace` puro e sobrevive a deploy fora de ordem), conferida contra uma função gêmea da TS, com teste de que as duas produzem a mesma string (a lição que a `0100` aprendeu à força com o digest).
7. **Idempotência por `arquivo_hash`.** A coluna existe desde a `0031` com o comentário "idempotência" e **nunca foi lida**. Dois applies do mesmo arquivo passam hoje — e o segundo apaga tudo que o primeiro criou, com uuids novos e os termos destruídos. Bloqueio de 24 h por filial com mensagem própria, não permanente (reimport legítimo após correção precisa passar).
8. **Comentários que mentem, corrigidos:** `comment on column eventos_admin.detalhe` descreve só metadado, e desde a F23 a coluna guarda **backups jsonb do acervo apagado** — quem reescrever as policies na virada vai classificá-la como metadado de baixo risco. E `importar.ts:35-36` diz "o conteúdo do CSV nunca é persistido", enquanto `import_logs.correcoes` guarda valores CRUS de célula desde a `0033`.
9. **Régua no `RUNBOOK-BANCO.md`:** toda `security definer` que receba id do cliente confere escopo ANTES de qualquer efeito — com o filtro incluindo parâmetro `text` (`p_backup_path`, `pode_escrever_arquivo_termo(p_nome text)`), não só `uuid`/`smallint`.

**Não entra.** `force row level security`. Nenhum `empresa_id`.

**Entregas.** Migration `0131`, `supabase/tests/import_fora_da_unidade.sql`, `cargo_dev.sql` estendido, `import_substituir.sql` (+5 casos), `src/lib/actions/erros.ts` (a mensagem de "backup informado não existe" diz "deste reset" e sairia mentindo no import), `src/lib/validators/importar.ts` (a gêmea TS da confirmação).

**Pronto quando.** Todos os roteiros verdes; comportamento com a WAP **idêntico**; o injetor derruba cada guarda nova quando removida.

**Trava.** `supabase/tests/definer_sem_tenant.sql` — enumera `pg_proc where prosecdef` e falha para função cujo corpo não cite a guarda de escopo, **por função NOMEADA e não pelo prefixo `exigir_`**: as cinco RPCs de gestão citam `exigir_gestao_de` e passariam verdes por um critério de prefixo. Exceções nomeadas para funções-gatilho (`aplicar_movimentacao`, `handle_new_user`, `colaborador_chave`) e para as 7 `rel_*`, que são `security invoker` e herdam a RLS do chamador — atenuante real: a superfície é menor que 37, e acertar as policies conserta as `rel_*` de graça.

**Dependências.** F51, F48.

**Risco.** Uma guarda no-op deixar de ser no-op e barrar operação legítima. Falha barulhenta (42501 em pt-BR), não silenciosa. **Mitigação:** ensaio primeiro, e cada guarda tem o par "recusa o alheio / **aceita o legítimo**" no roteiro.

**Reversão.** `create or replace` reemitindo o corpo anterior. O script de Storage é precedido de listagem e conferência de contagens.


---

## Bloco C — Os defeitos que já mordem

---

### F53 — A ordem exata das movimentações

**Objetivo.** Substituir o desempate por uuid aleatório — que já custou duas correções em produção — por uma sequência, **sem mudar um único número histórico**.

**Entra.**

- `alter table public.movimentacoes add column ordem bigint;`
- Backfill **deliberadamente compatível byte a byte com o desempate atual**: `row_number() over (order by data, created_at, (tipo = 'ajuste'), id)`. Como `rel_estoque_asof` hoje ordena `data desc, created_at desc, (tipo='ajuste') desc, id desc`, `ordem desc` reproduz exatamente a ordem de hoje. **Consequência: nenhum relatório histórico muda de número.** O que muda é o futuro — movimentações novas têm ordem exata de inserção, e o empate deixa de existir.
- **O UPDATE esbarra em `guarda_acervo`** (`0081`, `before insert or update or delete` em `movimentacoes`, `for each row`, que recusa **até para o service role**). O caminho doutrinariamente correto é abrir `set local estoque.dev_destrutivo = 'on'` **dentro da própria migration** — o mecanismo existe exatamente para isso, e o `set local` aborta com a transação. Backup do par `(id, data, created_at, tipo)` antes; `count(*)` e `count(ordem)` idênticos depois, na ata.
- `set not null`, `generated always as identity` com `setval` para `max+1`, `create unique index movimentacoes_ordem_uidx`.
- **Migration separada, mesma fase:** `rel_estoque_asof`, `status_apos_movimentacao` e `estornar_movimentacao_com_itens` passam a desempatar por `ordem desc`.
- Contexto obrigatório na ata: a premissa que protegia o sistema ("cada movimentação é uma transação") **deixou de valer** — `0117`, `0121`, `0122` e `0123` gravam mais de uma movimentação por transação, e `now()` é o instante de início da transação. O sistema já pagou duas vezes: `0054` ("resolvia errado em ~metade dos 1.002 ativos afetados") e `0087` ("defeito REAL da `0082` que atinge em cheio o acervo de produção", resolvido por **recusar** o empate em vez de ordená-lo).

**Não entra.** Paginação keyset (é F60 — esta fase entrega o cursor, não o uso). `(empresa_id, ordem)` (é F65).

**Entregas.** Migrations `0132` (coluna + backfill) e `0133` (o desempate), `supabase/tests/asof_desempate.sql`, ata com as contagens.

**Pronto quando.** `asof_desempate.sql` verde; um script de conferência mostra `rel_estoque_asof` idêntica em 12 datas de amostra antes e depois; duas movimentações do mesmo lote da F38 recebem `ordem` distinta e ordenada.

**Trava.** O unique + o roteiro + a asserção de que `rel_estoque_asof` não contém mais `id desc` no desempate.

**Dependências.** F46, F47.

**Risco.** Operação destrutiva por definição (UPDATE em tabela imutável, com a janela aberta). **Mitigação:** o backfill é escolhido para ser **semanticamente neutro**, o que retira do risco a parte irrecuperável; a janela é `set local`; backup e contagens obrigatórios.

**Reversão.** `drop column ordem cascade` + recriar as três funções nas definições anteriores. Minutos.

---

### F54 — O backup deixa de mentir, e a restauração é ensaiada

**Objetivo.** Fazer o "backup obrigatório" cumprir a promessa que a tela faz, e provar a restauração **antes** de existir cliente.

**Entra.**

- **Os `.docx` entram no backup.** Hoje `importar.ts:454-467` e `dev-destrutivo.ts` fazem `.from('termos').remove(arquivos)` e nenhum dos dois backups carrega os binários — `exportarAcervoFilial` e `montarBackupDoReset` fazem `select('*')` das LINHAS. Restaurar devolve `termos_gerados` apontando para objetos que não existem mais, e a frase da action ("NADA foi apagado — reset sem backup é proibido") é falsa para essa classe. Correção: **antes** do `remove`, `.copy()` server-to-server para `<prefixo do backup>/termos/`; se a cópia falhar, **não remover** — órfão no bucket é infinitamente melhor que documento assinado perdido, e o sistema já convive com órfãos.
- Campo `nao_incluido: []` no cabeçalho do JSON. Um backup que documenta os próprios limites é a única defesa contra restaurar acreditando ter restaurado tudo.
- `exportarAcervoFilial` para de ler `termos_gerados` INTEIRA e filtrar em TypeScript — `.overlaps('ativo_ids', ids)` em lotes. É a única das quatro leituras do backup sem recorte.
- **`urlBackup` e `listarImportLogs` ganham recorte.** É a cadeia mais curta de download do dump alheio e ela é **pela aplicação**, não pelo bucket: a signed URL é emitida pelo servidor com a credencial do admin, e o Storage não tem como saber que aquele admin é de outra empresa. Arrumar policies de Storage **não** fecha isso.
- **`scripts/db/restaurar.mjs` e o ensaio executado uma vez de verdade**, contra banco descartável, com o roteiro escrito no repositório. Dois cuidados que o desenho ingênuo erra: (a) a ordem de inserção não é só a das FKs — `movimentacoes` tem trigger `aplicar_movimentacao` que **recalcula o estado**; escolher a estratégia no desenho (inserir `ativos` em estado inicial e deixar o trigger derivar, OU inserir tudo com o trigger desabilitado dentro da janela), não no passo 4; (b) a conferência que vale mais que a contagem de linhas: reexecutar `rel_estoque_asof` na data de `exportadoEm` e comparar com as `contagens` do cabeçalho. **O ensaio inclui um termo `.docx`** — senão ele prova o caso fácil.
- `descartarBackupNaoUsado` no ramo de erro do import (o gêmeo já existe em `conflitos.ts`) — **com o client de sessão, não com service role**: `importar.ts:32-34` proíbe service role naquele módulo, e a policy `e_admin()` do bucket basta. Mais evento `import_falhou` em `eventos_admin`.
- Checagem 12 em `dev_checagens_integridade()`: backup órfão em `backups-import` — comparando contra `import_logs.backup_path` UNION `eventos_admin.detalhe->>'backup_path'`, senão a checagem acusa como órfão todo backup de import que falhou legitimamente.

**Não entra.** Retenção/expurgo de `import_logs` e do bucket (decisão de produto com prazo — pendência declarada do piloto). **Empobrecer os valores de `correcoes`**: o arquivo original não é guardado, e `de`/`para` é a única prova que resta; o remédio é retenção, não redução.

**Entregas.** `src/lib/actions/{importar,dev-destrutivo}.ts`, `src/lib/queries/import-logs.ts`, `src/lib/queries/dev-destrutivo.ts`, `scripts/db/restaurar.mjs`, `docs/RUNBOOK-BANCO.md` (seção "restauração"), migration `0134`, `src/lib/actions/backup-completude.test.ts`, `backup-formato.test.ts`.

**Pronto quando.** O ensaio de restore rodou, com termo incluído, e o resultado está colado na ata; um reset no ENSAIO produz backup que **contém** os `.docx`.

**Trava.** `backup-completude.test.ts` — toda Server Action que chame `.from('<bucket>').remove(` tem de conter a cópia daquele conjunto de caminhos antes. Pega a CLASSE (apagar artefato de Storage sem cópia), e a classe vai crescer com todo bucket novo. Mais `backup-formato.test.ts`, que congela as chaves de topo e o `nao_incluido` e reprova quem acrescenta tabela ao backup sem bumpar a `versao`.

**Dependências.** F52 (o prefixo estruturado do backup do import).

**Risco.** A cópia aumenta o uso do bucket no Free. Medir (hoje 67 arquivos / 5,2 MB); se o custo for real, a alternativa honesta é **mudar a frase da UI** com ata — o que não pode continuar é a promessa atual.

**Reversão.** `git revert` (os backups já copiados ficam, inofensivos).

---

### F55 — Observabilidade, sonda e alarme de integridade

**Objetivo.** Fazer o sistema avisar quando quebra, em vez de esperar alguém abrir a tela.

**Entra.**

- **`src/lib/observabilidade.ts` — `registrarFalha({ escopo, erro, ctx })`**, `server-only`, saída estruturada, com **`empresa` como campo reservado desde já**. Migrar os 94 `console.error` (o prefixo `[x]` vira o `escopo`). Exceções nomeadas: `src/app/error.tsx` e `global-error.tsx` são Client Components e não podem importar `server-only`. O funil tolera "sem usuário" como estado normal — 22 dos 94 estão em `lib/queries`, chamados também pelo visualizador, onde `idOperador()` é null, e `empresa` será igual.
- **`src/instrumentation.ts` com o hook `onRequestError`** do Next: erro estruturado (rota, digest, método; **nunca** dado pessoal nem segredo), visível nos logs da Vercel. Custo zero, sem dependência.
- **`/api/saude`**: `select 1` pela anon key, versão e commit. **Não** devolve estado de migração (informação de schema em rota pública). Atenção: o `matcher` de `src/proxy.ts:11-15` exclui só assets e **interceptaria** a rota.
- **`public.checagens_integridade_resumo()`**: `security definer`, `stable`, SQL fixo chamando `dev_checagens_integridade()` por dentro, devolvendo só `(chave, quantidade)` — zero linha de dado, segura para log e smoke. Guarda `e_admin()` (não `e_dev()`), para a conta do smoke alcançar. Hoje o único detector de corrupção de dado do sistema é um humano abrindo `/dev` — e a décima checagem nasceu **depois** do defeito que ela deveria ter detectado (`0111`).
- **`.github/workflows/saude.yml`**: Parte A do smoke a cada 6 h (sem sessão, sem segredo); Parte B uma vez por dia. Falha quando qualquer checagem hoje-zero passa de zero. Matar `--exigir-f12` e os três `preF12` — um flag que transforma falha em `n/a` para uma migration em produção desde julho é falso-verde puro. Os secrets `SMOKE_EMAIL`/`SMOKE_SENHA` são decisão de segurança: ata, conta dedicada de cargo mínimo, rotação registrada.
- **`supabase/tests/integridade_alarme.sql`**: planta cada estado impossível e afirma que a checagem correspondente o enxerga. Hoje as onze checagens são SQL sem roteiro que prove que elas veem o que dizem ver — o job `banco` prova que aplicam, não que funcionam.
- **`.env.local` aponta para o ENSAIO, não para produção** — uma linha, e é o item mais urgente e mais barato do dossiê inteiro. A lista `REFS_DE_PRODUCAO` de `scripts/env-guard.ts` **inverte** de negação para permissão (`REFS_DE_ENSAIO`): ref inventado passa a ser recusado. O consumidor lê o rótulo por RPC só-leitura, não por `select` direto — a `0090` faz `revoke all on public.ambiente from … service_role`.
- **`SUPABASE_ACCESS_TOKEN` sai do `.env.local`** (é credencial de ferramenta; o app nunca o lê), vira export de shell, ganha escopo reduzido, inventário e rotação registrada. Mais `.env.example` atualizado (regra 4) e `scripts/env-exemplo.test.ts`.

**Não entra.** Sentry ou qualquer agregador (dependência + custo). Dashboard. Alerta por taxa de erro — num sistema de nove usuários nunca dispara; o que falta é sonda sintética, não painel.

**Entregas.** `src/lib/observabilidade.ts`, `src/instrumentation.ts`, `src/app/api/saude/route.ts`, `.github/workflows/saude.yml`, migration `0135`, `scripts/env-guard.ts`, `.env.example`, `scripts/smoke/cobertura.test.ts`.

**Pronto quando.** Um erro provocado aparece estruturado no log da Vercel com rota e escopo e **sem** nenhum dado pessoal; o workflow agendado rodou e falhou ao plantar uma inconsistência; `db:reset` contra ref inventado é recusado.

**Trava.** Nenhum campo de `ctx` cujo nome case `/senha|token|key|hash|cpf/i` chega à saída; nenhum `console.error` em `lib/actions/**` e `lib/queries/**` fora do funil; `} catch {` proibido dentro de funções exportadas de módulos `'use server'`; `cobertura.test.ts` (toda chave de `dev-integridade.ts` aparece no smoke).

**Dependências.** F45.

**Risco.** Secrets do smoke no GitHub. Mitigação: conta dedicada, cargo mínimo, ata, rotação.

**Reversão.** `git revert`; a função nova fica inofensiva.

---

### F56 — O import sem WAP-ismo e sem bomba

**Objetivo.** Tirar o vocabulário da WAP do TIPO e do CÓDIGO, e consertar três defeitos do motor que hoje transformam erro de cadastro em arquivo recusado sem diagnóstico.

**Entra.**

- **Correção imediata, primeiro commit:** `src/lib/import/tipos.ts:71-76` define `FilialOficial` como união literal dos cinco nomes; `plano.ts:342` faz `filialPorSlug(filial.slug) ?? mapearUnidade(filial.nome)`; e `plano.ts:112-117` transforma `filialAlvo === null` em bloqueante em **toda** linha. A tela `/admin/filiais` deixa criar uma sexta filial com slug livre, sem aviso. **Uma sexta filial da WAP hoje já torna o import dela impossível**, com mensagem que culpa o ARQUIVO. Correção: bloqueante distinto `filial_fora_do_vocabulario` com mensagem verdadeira, mais aviso na tela de cadastro.
- `FilialOficial` vira `string` (o nome canônico da unidade); o conjunto válido vem do CADASTRO. `mapearUnidade(raw, deparaDaUnidade)` recebe o dicionário **por parâmetro**, no padrão da F39 (`rotuloTipoItem(slug, mapa)`), com o mapa descendo por prop a partir de um Server Component. `unidades_apelidos (filial_id, apelido)` — migration aditiva; as 18 chaves de `UNIDADES` viram seed da WAP. **`filialPorSlug` some**: o alvo é a unidade já selecionada na tela; o motor precisa reconhecer os APELIDOS da coluna Site, não a filial. Essa simplificação sozinha remove metade do acoplamento.
- Vocabulários de categoria e estado (`CATEGORIAS`, `ESTADOS` com `'rt wap'`/`'posse wap'`) pelo mesmo caminho.
- **Enums derivados do banco:** `import/tipos.ts` redeclara `StatusAtivo` e `CategoriaAtivo` à mão, e `deparas.ts:317` tem um `Exclude<StatusAtivo,'devolvido_fornecedor'>` que é **no-op** porque a união local nunca conteve o valor — alguém escreveu uma restrição acreditando que ela trabalhava. Trocar por `Enums<'status_ativo'>` e `Exclude<Enums<'categoria_ativo'>,'outro'>`, como `dominio.ts:7` já faz.
- **A regex de patrimônio numa fonte só:** 4 cópias em TS (inclusive `import/deparas.ts:166`, com semântica **divergente** — `\d{1,7}` com lookahead) + 16 ocorrências em 12 migrations. `PATRIMONIO_CANONICAL_RE` deriva de `PARTES_RE`; a quarta cópia é derivada com a quantificação explícita ao lado ou documentada como divergência deliberada.
- `PREFIXOS_PATRIMONIO` (`deparas.ts:152`) × `PREFIXOS_CONHECIDOS` (`scripts/import/normalizar.ts:91`): mesmos 7 valores, zero trava. Quinze minutos.
- **Tetos que conversam.** Três números independentes: 5 MB de arquivo, `MAX_LINHAS_PLANILHA = 20.000` (aplicado só no leitor `.xlsx`; **nunca no CSV** — `parse.ts:50-68` não tem teto de linha nem de coluna) e `bodySizeLimit: '8mb'`. O plano de 20.000 ativos sozinho já passa dos 8 MB, e o 413 acontece **antes** da action — sem log, sem `import_logs`, sem `eventos_admin`, com o backup possivelmente já no bucket. `conferirTetos(csv)` na **primeira linha** de `analisar()`, cobrindo linhas e colunas nos dois formatos; `MAX_LINHAS_PLANILHA` **derivado** do orçamento de body com medição registrada.
- **`FieldMismatch` deixa de ser descartado.** Uma linha com um `;` a mais importa valores nas colunas erradas com preview VERDE — e a operação seguinte apaga o acervo e recria a partir disso. Comparar `celulas.length` com `header.length` e emitir `linha_desalinhada`.
- `.max()` no `planoImportSchema` — hoje sem teto nenhum em array e em campo de texto, enquanto o schema das **correções** tem `MAX_CORRECOES`, `MAX_PARA`, `MAX_CRU`: o payload de auditoria é mais rigoroso que o payload que apaga o acervo.

**Não entra.** Onboarding (criar empresa/filial/colaborador/item pelo import) — é virada. O fallback por substring de `scripts/import/normalizar.ts:522-527` **não** é transplantado (heurística de planilha específica). `scripts/import/` não é generalizado — morre com o go-live.

**Entregas.** Migration `0136` (`unidades_apelidos` + seed), `src/lib/import/{tipos,deparas,plano,parse,limites,correcoes,index}.ts`, `src/lib/patrimonio.ts`, `src/app/(app)/admin/filiais/*`, `src/lib/import/limites.test.ts`, `deparas.test.ts`, `prefixos.test.ts`, `enums-sql.test.ts`, `patrimonio-sql.test.ts`, `sem-wapismo.test.ts`.

**Pronto quando.** O smoke do import passa contra uma unidade chamada `sede` com planilha 100% fictícia — **é a única prova que conta**; uma `FilialSelecionada` com slug inventado produz `filial_fora_do_vocabulario`; um CSV desalinhado é recusado; `limites.test.ts` reprova ao mudar um dos três números.

**Trava.** `sem-wapismo.test.ts` (nenhum literal dos cinco nomes em `src/**` fora de testes, ajuda e placeholders) — escrito **vermelho** antes, como definição de pronto. Mais `limites.test.ts`, `prefixos.test.ts`, `enums-sql.test.ts` (com um caso que falhe em `Exclude<…>` com valor fora da união), `patrimonio-sql.test.ts`.

> **Nota sobre a *allowlist* de `lib/ajuda/conteudo/**` no `sem-wapismo.test.ts`.** Medido: `src/lib/ajuda/conteudo/` tem **39 arquivos / 9.053 linhas — mas 4 deles são `.test.ts`**, então o conteúdo real são **35 arquivos / 5.914 linhas** e os testes, 3.139. Nele há 371 ocorrências de "filial" (519 contando "filiais"), 38 de "WAP" e 9 nomes de filial real. Em `src/lib/ajuda/` inteiro (54 arquivos, 11.413 linhas) são 549. As **424 asserções `toContain` de frase literal** estão espalhadas por dois níveis: 289 nos testes dentro de `conteudo/` e 135 nos da raiz. Isolar a ajuda da varredura é decisão consciente desta fase, não esquecimento — e a pergunta "o que acontece com a ajuda no primeiro cliente" está no §10, em aberto.

**Dependências.** F51, F52.

**Risco.** O import da WAP regride no De→Para. Mitigação: o seed é exatamente as 18 chaves de hoje; teste provando que os apelidos históricos continuam mapeando; smoke com CSV fictício antes do deploy.

**Reversão.** `drop table unidades_apelidos` + `git revert`.


---

## Bloco D — Forma

---

### F57 — Os quatro significados de filial, e o fim do fail-open

**Objetivo.** Dar nome distinto a cada significado hoje fundido, criar o lugar onde o recorte de leitura vai morar, e **tornar irrepresentável** o estado "sem recorte".

**Os quatro:**

| Hoje | Significado | Nome novo | Onde mora |
|---|---|---|---|
| `filiaisDeEscrita`, `Operador.filiaisEscrita`, `podeEscreverNaFilial` | Escopo de escrita (autorização) | `escopoDeEscrita`, `Operador.escopoEscrita`, `podeEscreverNoEscopo` | `src/lib/auth/papeis.ts` |
| — (não existe) | **Recorte de leitura** | `RecorteDeLeitura`, `recorteDe(operador)` | `src/lib/auth/recorte-leitura.ts` (novo) |
| `resolverFiliaisIds`/`…Slugs`, `filtroFilialPadrao` | Filtro de exibição (o que o usuário escolheu) | `SelecaoDeUnidades`, `unidadesMarcadasPorPadrao` | `src/lib/filtros/filial.ts` |
| `chave_identidade_ativo`, par patrimônio+service tag | Chave de identidade | `chaveDeIdentidade(unidadeId, patrimonio, serviceTag)` | `src/lib/ativos/identidade.ts` (novo) |

**Entra.**

- **Matar a convenção `[] = sem recorte`.** `resolverFiliaisIds` devolve `SelecaoDeUnidades = { modo: 'todas' } | { modo: 'lista'; ids: readonly number[] }` — que o módulo **já usa internamente** (`selecaoFilialIds` devolve `{ modo }` e a função só o achata na saída). É desfazer um achatamento.
- **A interseção obrigatória com tipo nominal.** `UnidadesEfetivas` é um *branded type* que **só** `efetivar(recorte, selecao)` produz. Toda query recebe `UnidadesEfetivas`, nunca `number[]`. Hoje `efetivar` é a identidade (o recorte é universal); na virada ela ganha `empresa_id` e **nenhum call-site precisa ser encontrado à mão**.
- **O valor para "linha que não pertence a unidade nenhuma"** — `resolverFiliaisSlugsSemPadrao` existe por decisão explícita da F25 §4.7: o histórico de gerados tem snapshots CONSOLIDADOS com `filial_id is null`, que sumiriam sob recorte. O tipo precisa representá-lo, senão a refatoração quebra `/relatorios/gerados` em silêncio — o defeito que ela existe para evitar.
- **Estender às escritas:** os ~39 call-sites de `src/lib/actions/**`, não só os ~70 de `queries/`. É o lado em que o fail-open custa exclusão, não leitura.
- **`compras.ts` corrigido:** aplica a regra de identidade GLOBAL (`chavePatrimonio` + `.in('patrimonio', …)` **sem cláusula de filial**) enquanto o índice do banco é por filial desde a `0091`. Um classificador por identificador não o pegaria, porque ali a identidade aparece como QUERY, não como nome.
- **`chaveVersao` ganha trava TS↔SQL.** `queries/gerados.ts:55` é um **espelho em TypeScript da chave única do snapshot** (`periodo_de|periodo_ate|filial_id`), sem trava — a mesma classe de `colaborador_chave`/`chave-sql.test.ts`, que este projeto já travou seis vezes. Ela alimenta a badge "superada" por uma consulta em `:172` **sem recorte nenhum**, com `catch` que degrada para Map vazio. Na virada, consolidado de A e de B produzem a chave idêntica `periodo|periodo|null`. A trava nasce agora; o `empresa_id` entra na F65, junto com o índice.
- Unificar as constantes homônimas de slug (`SLUGS_RESERVADOS` privado em `validators/admin.ts:286`, `'geral'`/`'todas'` em `queries/gerados.ts:61` e `papeis.ts:204`, e o homônimo sem relação em `ajuda/registry.ts:133`) em `src/lib/unidades/slugs.ts`. Trava estreita: os literais não aparecem em `src/lib/**` fora desse módulo (não em `src/**` — `components/` tem textos legítimos).
- Generalizar a validação de pertinência de `/itens/conferencia` para **as 8 rotas** que leem `sp.filial`/`params.filial`, num helper único. Transforma "id alheio → tela vazia ambígua" em recusa explícita: observabilidade de isolamento de graça.
- **`docs/INVENTARIO-LEITURAS.md`** — os ~109 call-sites de `.from('ativos'|'movimentacoes'|'lancamentos_item'|'pendencias_item'|'colaboradores')` listados e classificados arquivo a arquivo: precisa de `empresa_id` explícito, ou confia na RLS. **Esta lista é o orçamento verdadeiro das fases F63–F67** e é a entrega mais valiosa da fase.

**Não entra.** Renomear a tabela `filiais` (ver §7). Mudança de rota. `empresa_id`.

**Entregas.** `src/lib/auth/recorte-leitura.ts`, `src/lib/unidades/slugs.ts`, `src/lib/ativos/identidade.ts`, `filtros/filial.ts` reescrito, `auth/papeis.ts` renomeado, ~109 call-sites migrados, `src/lib/filtros/recorte.test.ts`, `src/lib/unidades/rotas.test.ts`, `src/lib/relatorios/chave-versao-sql.test.ts`, `docs/INVENTARIO-LEITURAS.md`.

**Pronto quando.** `npx tsc --noEmit` e `npm run build` limpos; o smoke passa idêntico; nenhuma tela mudou; a lista dos 109 existe e está classificada; `?filial=<id de outra filial>` responde recusa explícita nas 8 rotas.

**Trava.** O tipo nominal `UnidadesEfetivas` — **o compilador é a trava, não um grep**. Mais `recorte.test.ts` (prova que o tipo não consegue representar lista vazia como "tudo"), `rotas.test.ts` (assert `>= 8`) e a trava da `chaveVersao`.

**Dependências.** F49, F50.

**Risco.** Refatoração larga (~109 arquivos) que pode mudar comportamento em silêncio nos três casos-limite documentados: consolidado com `filial_id is null`; slug de filial desativada preservado de propósito; operador sem vínculo que hoje cai em "todas" com o ⚠ explicando. **Mitigação:** escrever a tabela de casos (cargo × vínculos × parâmetro) **antes** do refactor, ver os três passarem no código atual, e só então mexer. Migrar em lotes por superfície, com o smoke entre eles.

**Reversão.** `git revert` — grande, por isso os lotes.

---

### F58 — A fronteira tipada do banco

**Objetivo.** Fazer o TypeScript voltar a conferir o que sai do Supabase, para que uma coluna ausente (`empresa_id`, amanhã) seja erro de compilação e não `undefined` silencioso.

**Entra.**

- **`src/lib/supabase/rpc.ts` — a porta única.** `chamarRpc(client, nome, args)` tipada por `Database['public']['Functions']`, admitindo `| null` onde o gerador mente, e **devolvendo o BUILDER** (não o `Promise` resolvido) — as 8 chamadas `rel_*` usam `Promise.all` sobre builders e `.single()`/`.maybeSingle()` precisam sobreviver. `filialParaRpc` (`rpc-filial.ts:33`, o cast documentado em 26 linhas) **some**, porque o *mapped type* admite `| null`; os 15 `as unknown as Json` somem junto.
- **`src/lib/supabase/linhas.ts`** com `linhasDe`/`linhaDe` conferindo a forma por Zod (já é dependência). Escopo: **todos os ~50 pontos**, não só os 22 `as unknown as` — os ~28 casts simples (`(data ?? []) as ItemCatalogo[]`, `r.dados as AnySnapshot`) apagam o tipo exatamente igual.
  - **Ordem dos lotes, corrigida:** *lote 1* é `queries/tipos-item.ts` (a superfície real do viewer) e `queries/relatorios/**`; *lote 2* é o resto; **`gerados.ts` fica por último e nunca usa `.strict()`** — é o único ponto do sistema onde uma forma **antiga** precisa passar (`AnySnapshot = SnapshotRelatorio | SnapshotRelatorioV2`, `tipos.ts:309`), e começar por ele é escolher o pior caso primeiro.
- Desempenho: `.passthrough()` nas leituras de lote (export, backup, histórico paginado), `.strict()` só nas pequenas; harness mede antes/depois.
- **`erros.ts` com lista enumerável.** Ele traduz por substring — 63 ramos sobre ~110 substrings, das quais 8 são nomes de constraint e ~100 são o TEXTO LIVRE dos `raise exception`. `CONSTRAINTS_TRADUZIDAS` + `MSG_SQL` nomeadas, com teste que confere existência nas migrations, **case-insensitive** (o `erros.ts:20` faz `toLowerCase()` e o SQL escreve com maiúscula; sem isso o teste nasce com 35 falsos negativos). A virada reescreve RPCs — e reescrever RPC é a hora clássica de reescrever a mensagem, sem nome de objeto para uma trava casar. Incluir `versao-snapshot.ts:43`, que casa a violação **pelo nome do índice** `relatorios_gerados_periodo_filial_versao_uidx` — recriá-lo com nome novo na F65 mata a segunda pista do laço de renumeração da F29.

**Não entra.** Mudar o gerador. Trocar enum por `text + CHECK` (o argumento é bom — `alter type … add value` não pode ser usado na mesma transação que o cria, e o projeto pagou isso três vezes: 0044/0045, 0046/0047, 0108/0109 —, mas os enums estão em produção com 126 migrations de história, views e funções dependentes; registre a lição no runbook e não faça a conversão). Tocar em `database.ts` à mão.

**Entregas.** `src/lib/supabase/{rpc,linhas}.ts`, 37 chamadas de RPC migradas, ~50 leituras migradas, `rpc-unica-porta.test.ts`, `sem-cast-de-leitura.test.ts`, `erros.ts` + teste.

**Pronto quando.** Zero `.rpc(` fora da porta; zero cast de leitura em `queries/`+`actions/` fora da allow-list justificada; `tsc --noEmit` limpo; TTFB medido não regride mais que 10 %.

**Trava.** `rpc-unica-porta.test.ts` é de **arquitetura**, não de grafia: não há como escrever a chamada de outro jeito (varre também `scripts/`, ou declara por que os isenta). `sem-cast-de-leitura.test.ts` reprova por **forma** — `as <Identificador>` ou `as unknown as` aplicado a `data`/`(data ?? [])` —, não por texto: uma busca por `as unknown as` deixaria de fora os 28 casts simples.

**Dependências.** F57 (as assinaturas mudam lá; o retorno muda aqui — a ordem inversa escreve as duas vezes), F47.

**Risco.** Zod por linha vira regressão em leitura de lote. Mitigação: `.passthrough()` e o critério de pronto acima.

**Reversão.** `git revert`.

---

### F59 — A doutrina do predicado, escrita e travada

**Objetivo.** Escrever a régua do predicado de recorte **antes** da primeira policy de tenant, e torná-la impossível de violar — sem reescrever policy de produção para "praticar".

**A correção de rota que esta fase carrega.** A leitura ingênua diz "ensaiar reescrevendo as 12 policies de escrita com `filial_id`, para errar barato". O ensaio, porém, **não está na reescrita: está na trava**. A `0107` já mediu o ganho do padrão içado em −45% (`cost=164.50 → 89.76`) numa policy de **escrita**, que toca poucas linhas, num sistema de nove usuários — isso é milissegundos. Reescrever 12 policies de autorização em produção para ganhar milissegundos e treinar é risco em produção por valor pedagógico. **Escreva a trava; não reescreva as policies.**

**Entra.**

- **A doutrina escrita.** `docs/MATRIZ-REGRAS.md`: predicado de recorte é sempre `col = any(array(select public.<fn>()))`, **nunca** `fn(col)`; a função de recorte não recebe parâmetro que venha da linha; parâmetro de recorte em RPC é obrigatório e não-anulável.
- **`src/lib/validators/policies-initplan.test.ts`** — reprova qualquer policy cujo predicado passe nome de coluna como argumento para uma função, **inclusive nas de SELECT** (hoje limpas; sem isso, a primeira policy de tenant escapa por não estar no escopo), com lista de exceções que carrega o MOTIVO por escrito ao lado de cada nome. Hoje a exceção legítima é `pode_escrever_filial(filial_id)`, que **depende da linha de propósito** e fica documentada como tal. **É a trava mais importante do plano inteiro**: é ela que, na F66, barra `e_membro(empresa_id)`.
- **A forma-alvo especificada, para o executor da F62/F66 não ter de inventar.** Com a decisão 6 (cargo por empresa), todo predicado que dependa de cargo vira **função sem parâmetro que devolve o CONJUNTO em que o chamador tem aquela capacidade**:
  - `empresas_do_membro() → uuid[]` — recorte de leitura;
  - `empresas_de_escrita() → uuid[]` — escopo de escrita no nível de empresa;
  - `empresas_de_admin() → uuid[]` — capacidade administrativa;
  - `unidades_de_escrita() → setof (empresa_id uuid, filial_id smallint)` — escopo de escrita no nível de unidade.

  *(Nota F59, 16/09/2026: o tipo das três primeiras é **`setof uuid`**, não `uuid[]` — consumido por `= any (array (select …))`, `uuid[]` ERRA no conjunto vazio e no NULL. A forma-alvo inteira, com a de pares, está na emenda F59 da `MATRIZ-REGRAS.md`, R-ACC-67 e R-ACC-68.)*
  Todas `language sql stable security definer set search_path`, e toda policy as consome içadas. Assim o cargo deixa de ser atributo global consultado por linha e vira conjunto avaliado uma vez por statement — **é essa forma que torna a decisão 6 barata em vez de catastrófica**.
- **`scripts/perf/medir-rls.mjs`**: mede as duas formas sobre os `ativos` de produção pelo método da `0107`. O número vai para a ata e é a linha de base contra a qual a F66 é comparada.
- **Correção dos documentos que hoje ensinam o padrão errado.** `docs/PLANO-PRODUTO-MULTIEMPRESA.md:71` propõe `e_membro(empresa_id)`. Corrigir **copiando** a forma já escrita em `docs/SYSTEM-DESIGN-ACERVO-2026-08-31.md:193-196` (reinventar o texto é como as duas versões divergem), com cabeçalho de status dizendo que a decisão de 09/2026 é **migração in-place aditiva sobre este repositório** e que as seções de schema valem como catálogo de requisitos, não plano de execução. `docs/README.md:60-64` atualizado (ainda diz "ainda não foi decidida"). *(Nota F59: o trecho estava em `:67-71`.)*
- **`docs/ESPECIFICACAO.md` ganha o cabeçalho de escopo.** Ela é a autoridade nº 1 do `CLAUDE.md`, tem 478 linhas e **80 menções a "filial"** descrevendo um sistema mono-empresa. A partir da F62 todo executor que a abrir encontra a autoridade nº 1 contradizendo o que ele acabou de construir — e a regra manda resolver pela spec. O cabeçalho declara: *"esta spec descreve o sistema mono-empresa; as fases F62+ acrescentam a camada de empresa, e para essa camada a autoridade é o `PLANO-MULTIEMPRESA.md` até a spec ser emendada na F71"*.

**Não entra.** Reescrever as 12 policies de escrita. `empresa_id`. Mudar o que as policies autorizam.

**Entregas.** `src/lib/validators/policies-initplan.test.ts`, `scripts/perf/medir-rls.mjs`, `docs/MATRIZ-REGRAS.md`, `docs/PLANO-PRODUTO-MULTIEMPRESA.md`, `docs/ESPECIFICACAO.md`, `docs/README.md`.

**Pronto quando.** `policies-initplan.test.ts` passa verde contra as 54 policies vivas de hoje e **reprova** quando se acrescenta uma policy de teste com `fn(coluna)`; a medição está na ata; os quatro documentos não ensinam mais o padrão lento.

**Trava.** `policies-initplan.test.ts`.

**Dependências.** F48, F47.

**Risco.** Baixo — a fase não toca produção. O risco é o teste nascer com exceções demais e virar decorativo: cada exceção carrega motivo escrito, e a lista é catraca que só encolhe.

**Reversão.** `git revert`.

---

### F60 — O recorte que corta scan, e o custo do caminho quente

**Objetivo.** Fazer as RPCs de relatório recortarem **por dentro** em vez de filtrar na saída, e parar de pagar duas vezes por request o que já é caro.

**Entra (dois commits internos, nesta ordem).**

**Commit 1 — o custo, sem tocar em motor:**

- `cache()` em `contarConflitosAbertos` e `contarPendenciasAbertas` — hoje o dashboard as executa **duas vezes** no mesmo request (layout **e** página), e só três funções da casa são memoizadas. A chave do memo é o ARGUMENTO: verificar que o array de slugs é estável entre as duas chamadas, não supor.
- `getKpis` deixa de ler `ativos` INTEIRA (paginada, ~1.600 objetos materializados numa função serverless) para produzir 8 contadores na rota mais visitada: `count exact head` por status ou `group by categoria, status`. `kpisDeEstado` continua função pura e só muda de fonte.
- **A lista de `/ativos`:** decidir explicitamente o `count`. Ela paga `count: 'exact'` a cada render **e** busca com oito `ILIKE` de curinga à esquerda. Com predicado de tenant somado, é a combinação que transforma lista em incidente. Ou `estimated`, ou `planned`, ou teto com aviso — mas escrito, não herdado.
- **`cap` como terceiro parâmetro OBRIGATÓRIO de `paginarTodos`** — transforma a omissão em erro de TypeScript e dispensa teste. Junto, o laço interno vira **keyset** (todas as chamadas já ordenam por ordem total, o pré-requisito), usando `movimentacoes.ordem` da F53. Nas listas de tela o OFFSET pode ficar, com a decisão registrada.
- Teto explícito nas três tabelas do relatório, com aviso na tela (padrão de `filaDeConsolidacao`) — hoje `CAP_PAGINACAO = 100_000` **lança** em vez de truncar, e um dia isso é uma exceção na cara do gestor. Os KPIs continuam exatos (não vêm dessas linhas).
- `maxDuration` explícito nas rotas do grupo `(app)` que leem de `lib/queries` — hoje existe em **uma** rota só; e conferir/fixar `statement_timeout` para o papel que serve o visualizador, hoje o único caminho **sem** o teto de 8 s do `authenticated`.
- Índice parcial `lanc_item_criado_por_idx (criado_por, created_at desc) where estorna_id is null` — a única FK do levantamento da `0124` que ficou de fora por decisão de categoria e é consultada em todo render de `/itens`. Medir antes/depois e registrar o plano no cabeçalho (regra 4).
- **Consertar o harness** `scripts/perf/medir-itens.mjs`, que mede um `SELECT` **sem `WHERE` nenhum** — forma que o app nunca emite — e por isso produz conclusões falsas nas duas direções. (É por isso que `lanc_item_ordem_lista_idx` **não** entra: os 708 ms que o justificariam vêm dessa medição inválida, e `lanc_item_item_filial_idx` já serve a forma real.)

**Commit 2 — o motor:**

- **`p_filial smallint` → `p_filiais smallint[] NOT NULL`** nas RPCs `rel_*`. `(p_filial is null or col = p_filial)` é não-sargável e, pior, é **a forma que a próxima fase copia**. Duas migrations: criar com nome novo → migrar os 10 chamadores (a F58 deixou porta única) → dropar a velha. **Entre as duas, o app novo tem de estar no ar** — senão o app velho chama a função dropada e recebe 404 do PostgREST. `grant execute … to service_role` obrigatório (é por esse papel que o visualizador lê hoje). `db:types` no mesmo commit.
- **Não matar `estoqueForaDasColunas`:** o consolidado hoje soma lançamentos de QUALQUER filial, inclusive desativada, e a divergência com a soma das colunas é feature declarada (`itens/page.tsx:187-191`). A RPC nova precisa de **dois níveis** via `grouping sets` — `p_filiais` (as colunas) e "tudo do recorte de cima" —, não "a soma do array que eu passei". Sem essa emenda, o número vira sempre 0, a tela mente e o teste correspondente passa.
- `rel_estoque_asof` reescrita: hoje a CTE `efetivas` varre `movimentacoes` inteira com anti-join, o `distinct on (ativo_id)` obriga a ordenar tudo, e `p_filial` é aplicado no FIM sobre uma **coluna calculada**. Inversão por `join lateral` ancorado em `public.ativos a` — servido por `mov_ativo_idx (ativo_id, data desc)` **e** `movimentacoes_estorno_de_idx` (`0106:31`); dizer isso na migration, senão alguém mede sem o segundo e conclui que não ajudou. Preservar o predicado `existe` e a precedência do ajuste.
- `/itens` deixa de disparar `1 + N_filiais` varreduras do diário por render.
- `buscarEstornosAteData` ganha `.in('estorno_de', ids)` alimentado pelos ids já lidos no período. **Não** ganha filtro de filial: `estornar_movimentacao_com_itens` grava a filial ATUAL do ativo (`0122:205-219`), não a da movimentação estornada, e filtrar apagaria silenciosamente a marca "estornada" no relatório da filial de origem. Na virada o recorte é de **empresa**, que é seguro porque estorno nunca cruza empresa.
- **`v_colaboradores_textos` e `/admin/colaboradores` entram aqui.** A view varre `movimentacoes` e `lancamentos_item` inteiras com função por linha e `mode() within group`; `listarColaboradoresAdmin` embute duas contagens por pessoa sem paginação de tela. É `security_invoker`, então a RLS filtra linhas mas o `group by` continua rodando sobre tudo que passou — o mesmo mecanismo de `v_conflitos_filiais`, que a F67 trata. Materializar o recorte antes do agregado, ou paginar a tela.

**Não entra.** `lanc_item_ordem_lista_idx` (motivo acima). Trocar a busca de `/ativos` para prefixo — desfaz explicitamente a correção da F27/B5, que existe porque colar a service tag na busca devolvia vazio; ou se habilita `pg_trgm` (extensão nativa, R$ 0, mas exige aprovação registrada), ou não se mexe.

**Entregas.** Migrations `0137`–`0140`, `src/lib/queries/relatorios/*`, `src/lib/queries/itens.ts`, `src/lib/queries/colaboradores.ts`, `src/app/(app)/layout.tsx` e `page.tsx`, ~10 `page.tsx` com `maxDuration`, `scripts/perf/medir-itens.mjs`, `src/lib/validators/rpcs-recorte-sql.test.ts`, `docs/perf/asof-orcamento.json`.

**Pronto quando.** `asof_desempate.sql` verde; `explain analyze` antes/depois registrado; o consolidado de `/itens` continua divergindo da soma das colunas exatamente quando deve; `paginarTodos` não compila sem `cap`; TTFB melhora ou empata em todas as rotas medidas.

**Trava.** `rpcs-recorte-sql.test.ts` — regra **POSITIVA**: toda função `rel_*` declara o parâmetro de recorte, ele não é anulável, e o corpo o liga a uma coluna com `= any(` ou `=`. (Proibir a substring `is null or` é frágil: `or p_x is null` invertido e `coalesce(p_x, col) = col` passam.) O teste replica as migrations em ordem para achar o corpo VIVO, senão os corpos históricos (0016, 0019, 0022, 0045, 0047, 0054, 0109) reprovam para sempre e ele é desligado na primeira semana. Mais `cap` obrigatório pelo compilador e o orçamento de as-of versionado, que **falha quando o arquivo está ausente ou velho demais**.

**Dependências.** F53 (o cursor), F58 (a porta única).

**Risco.** É o motor dos relatórios. Mitigação: roteiro antes/depois; conferência de 12 datas de amostra contra produção; as duas migrations separadas, com o `drop function` só depois de o app novo estar no ar.

**Reversão.** `create or replace` da definição anterior. A única parte não reversível é a janela do `drop`, por isso ela é a segunda migration.

*(Nota F60, 17/09/2026: a execução mediu esta ficha e a corrigiu em seis pontos — `NOT NULL` em parâmetro de função é erro de sintaxe (o "não-anulável" virou a conjunção direta `= any`, a porta e a trava); as migrations são `0141`–`0145`, não `0137`–`0140`; os "10 chamadores" eram 8 no app, 1 pela porta, 7 diretos em scripts, 59 chamadas em 8 roteiros e 2 mutações; a divergência de `/itens` mora em `lib/itens/lista.ts` e `itens-table.tsx`; no corpo final do as-of só `mov_ativo_idx` serve a lateral; e a reversão depois do `drop` é recriar as velhas com os grants, não `create or replace` de volta. A régua está na emenda F60 da [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md); a ordem de rollback, no Anexo A do [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md).)*

---

### F61 — Os pontos de injeção da UI  ⟵ **última fase de preparação**

**Objetivo.** Criar, sem refatorar nada grande, os lugares onde "a empresa" vai entrar na interface — e fechar as correções pequenas que a virada tornaria caras.

**Entra.**

- **`Marca` com par de contraste e sigla parametrizável.** Hoje `marca.tsx:21-28` tem `text-black` fixo no `cn()` e a string `WAP` literal na linha 27. Trocar por tokens pareados e `sigla?: string` (default `'WAP'`); `label`/`labelClassName` já existem. **Não** trocar os 18 `text-white` cegamente — só os 7 arquivos que estão sobre `bg-brand-dark`. `src/app/layout.tsx` (metadata "Estoque TI · WAP") no **mesmo commit** da trava, senão a suíte nasce vermelha.
- **Régua de layout destravada onde importa.** `consistencia.test.ts:130` faz `p.endsWith('/') ? arquivo.startsWith(p) : arquivo === p` — qualquer arquivo criado hoje em `src/components/admin/` ou `src/components/relatorios/` é isento **por construção, sem ninguém listá-lo**, e são justamente os diretórios onde a UI de tenant vai nascer e onde vive a superfície do visualizador. Escopo desta fase: **remover a isenção por prefixo desses dois diretórios**, converter os culpados que aparecerem, e pôr catraca `SOB_REGRA.length` que só cresce. Os outros prefixos ficam, nomeados, com o motivo escrito.
- **Verde de sucesso tokenizado.** `--selo-em-estoque`/`--selo-em-estoque-texto` **já existem** em `globals.css:174-175` e `:293-294` com os valores certos nos dois temas. São **12 sítios** (não 10 — faltam `relatorios/manutencao-casos.tsx:47` e `relatorios/medidor-minimo.tsx:22`). `<Badge variant="sucesso">` no molde de `warning`, que já é adição do projeto. **Decidir explicitamente** o destino de `medidor-minimo.tsx`: o verde ali significa FOLGA de medidor, não "em estoque" — mapeá-lo para `--selo-em-estoque` é escrever o token errado; ou token próprio, ou ata. `TETO_PALETA_CRUA` desce para o número medido.
- **`ConfirmacaoDigitada` ganha o primeiro consumidor:** a mesa de conflitos (`mesa-conflitos.tsx:539-551`) é a única confirmação MUDA do sistema — sem `aria-invalid`, sem `aria-describedby`, sem dica — e é o único lugar fora de `/dev` onde se apaga cadastro de ativo, com o texto esperado GERADO (`APAGAR <N>`) e não copiado da tela. O componente precisa de `mono` (a mesa usa `font-mono`) e `spellCheck={false}`.
- **`useDialogoSemeado`** — 3 de 5 diálogos de CRUD do admin usam `onOpenChange={setAberto}` direto com `useState` inicializado de prop, e o `tipo-item-dialog` já tem o `mudarAberto` correto **e o comentário explicando**. O diálogo de EMPRESA vai ser copiado de um dos cinco. Varredura em `src/components/**/*-dialog.tsx`, não só `admin/`.
- **`url-filtros` unificado** — 3 dos 5 filtros reimplementam a base da URL e perdem o fix do `useSearchParams()` atrasado. **Promover para `src/components/filtros/url.ts`, NÃO para `src/lib/`**: o módulo é `'use client'` e guarda estado de MÓDULO (`let pendente`), e o `CLAUDE.md` registra o que isso custou com `checklist-lote.ts`. Documentar que `pendente` é compartilhado.
- **`chaveDoEscopo` nas 7 chaves de storage** (as duas de `*-evento.ts` são CustomEvent, não storage). Prioridade nas **3 de `localStorage`** — `wap:compra:defaults` guarda uma FILIAL e atravessa abas, sessões e dias. Mesma função que a F50 usou para o nome do canal de realtime.
- **O crédito de autoria vira decisão, não default.** `credito-autor.tsx:19-20` tem `const AUTOR = 'vmatusita'` em três pontos: rodapé do login, pé da sidebar, rodapé de `/versoes`. Num sistema interno é escolha sua; num produto vendido a terceiros é decisão comercial. Esta fase o torna **parametrizável e desligável por empresa**; a escolha do que exibir fica no §9.

**Não entra.** Decomposição de `PassoMovimentacao` (29 props), `nova-compra-form` (32 `useState`), `importar-wizard`, `grupos-erros`. Migração para react-hook-form. Trocar o `<datalist>` por listbox própria. Cor por empresa. Tudo isso está no §8, como backlog PATCH.

**Entregas.** `marca.tsx`, `src/app/layout.tsx`, `badge.tsx`, 12 sítios do verde, `mesa-conflitos.tsx`, `use-dialogo-semeado.ts`, `src/components/filtros/url.ts`, `credito-autor.tsx`, `consistencia.test.ts`, `cores.test.ts`, 6 a 8 `.test.tsx` usando o rig da F45.

**Pronto quando.** `components/admin/` e `components/relatorios/` estão sob a régua com catraca; `TETO_PALETA_CRUA` baixou; a mesa de conflitos anuncia o erro de confirmação; nenhum pixel mudou onde não devia (fotos de `scripts/design/capturar.mjs` antes/depois).

**Trava.** Régua por arquivo nos dois diretórios + catraca; regra absoluta de tinta **com lista de exceções nomeada** (a derivação automática dos comentários do CSS faria a regra proibir `amber-100` no dia em que alguém declarar um selo âmbar, inclusive nos 302 usos legítimos de callout); `dicaConfirmacaoNaoConfere` só importável de `components/layout/`; `dialogo-semeado.test.ts`; `chaveDoEscopo` como única construtora de chave de storage.

**Dependências.** F45 (rig), F50 (`confinamento-viewer.test.ts` derivado — **obrigatório**, porque esta fase leva componentes de `layout/` para dentro das telas de relatório).

**Risco.** A régua revela mais arquivos que o esperado nos dois diretórios. Mitigação: rodar o teste sem os dois prefixos é a **primeira entrega**, e o resto da fase é orçado depois disso; se estourar, converte-se `admin/` e `relatorios/` fica para F61B.

**Reversão.** `git revert`; as fotos de design são a evidência.

*(Nota F61, 17/09/2026: a execução mediu esta ficha e a corrigiu em oito pontos — a isenção por prefixo está em
`consistencia.test.ts:132`, não `:130`; são **45 arquivos e 113 violações**, não 44 e 109; o cromo escuro são **oito**
arquivos (o oitavo é `viewer-nav.tsx`, sem `bg-brand-dark` próprio); o crédito tem **quatro** chamadas, uma delas num
componente sem consumidor; um `sucesso` no molde do `warning` (token com opacidade) **repintaria** os selos, então a
variante usa o par cheio `--sucesso`; `medidor-minimo.tsx` tem **duas** linhas verdes e ganhou token PRÓPRIO de folga;
a trava da dica **reprovaria no dia** (três importadores fora de `layout/`), e por isso as QUATRO confirmações migraram
juntas (decisão ii do Johnny); os diálogos de CRUD do admin são **seis**, quatro com o defeito, mais o de relatórios; e
só **dois** filtros perdiam o fix — o terceiro tinha uma cópia em `useRef`. Duas coisas que a ficha não previa: o
vazamento de filtro ENTRE rotas (`/itens` → `/itens/historico`), fechado com teste vermelho antes da correção, e a
impossibilidade de usar `scripts/design/capturar.mjs` (o `.env.local` aponta para o ensaio, que guarda cópia dos dados
reais) — a prova visual passou a ser uma prévia estática nova, `scripts/design/previa-f61.tsx`. A régua está na emenda
F61 da [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md); o censo e as doze decisões, em [`PLAN-F61.md`](PLAN-F61.md).)*

---

# § 6 — A FRONTEIRA

> **Última fase de preparação: F61.**
> **Primeira fase da virada: F62.**

Ao fim da F61 o sistema continua mono-empresa, com o mesmo comportamento visível de hoje, mas: o CI reprova e o deploy não passa por cima dele; migration aplicada não pode ser editada e o CI de banco roda sem Docker; existe prova de que os roteiros SQL conseguem falhar; as quatro superfícies de segurança estão enumeradas por catálogo; as fronteiras de módulo têm nome, guarda e trava; a RPC de import cabe numa tela e tem guardas de escopo no-op; o desempate das movimentações é exato; o backup contém os `.docx` e a restauração foi ensaiada uma vez; existe funil de erro e sonda agendada; o import funciona para qualquer unidade; "filial" tem quatro nomes distintos e o estado "sem recorte" é irrepresentável no tipo; a fronteira do banco é tipada e tem porta única de RPC; a forma do predicado de RLS está escrita e travada por teste; e a UI tem os pontos de injeção prontos.

**Nenhuma linha de F45 a F61 é desperdício se o multiempresa nunca acontecer.**

> **A fronteira foi alcançada em 17/09/2026, na versão `1.66.0`** (F61 · `docs/RELATORIO-F61.md`, seção "A fronteira").
> As dezessete fases de preparação estão no ar; da F62 em diante, cada fase acrescenta estrutura que só o multiempresa
> usa.

De F62 em diante cada fase acrescenta estrutura que só o multiempresa usa. Todas continuam aditivas, reversíveis e com estado de repouso — mas custam sem render, se o produto parar.


---

# § 7 — PARTE II: A VIRADA (F62 → F73)

---

### F62 — A raiz do tenant e o cargo por empresa

**Objetivo.** Criar a hierarquia empresa → filial, mover o cargo de `profiles` para `membros`, e criar as funções de recorte — com tudo inerte: nada no app lê nada disso.

**Por que esta fase é a mais pesada da virada.** A decisão 6 (uma conta, vários vínculos) tem uma consequência que não pode ser adiada: **`profiles.papel` é hoje um cargo GLOBAL por pessoa** (`0061:63`, com o comentário dizendo que ele mora ali por decisão do ADR §4). Um consultor que seja admin no cliente A e consulta no cliente B **não é representável**, e migrar depois toca `papel_atual()`, `e_admin()`, `e_dev()`, `pode_escrever()`, `pode_escrever_filial()`, as 5 RPCs de gestão de conta, `handle_new_user`, `operador_filiais` e as 54 policies. Fazer isso **na fase que cria `membros`**, com uma empresa só e nenhum cliente dentro, é a única janela barata que existe.

**Entra.**

- **`public.empresas`**: `slug` com CHECK de formato **e lista de reservados fechada** (`admin`, `api`, `app`, `auth`, `geral`, `login`, `plataforma`, `r`, `relatorios`, `todas`, `versoes`, `www`…), `razao_social` e `cnpj` separados do `nome` de exibição (o termo diz FRESNOMAQ, o sistema se chama WAP — são campos diferentes), `patrimonio_prefixo`/`patrimonio_digitos` (a máscara vira dado), `cor_acento` com CHECK hex, `config jsonb` com `check (jsonb_typeof(config) = 'object')` — sem ele `'"texto"'::jsonb` entra e quebra todo consumidor. Empresa WAP inserida.
- **`public.membros (id, empresa_id, profile_id, papel, ativo, created_at)`**, com `unique (empresa_id, profile_id)`. Backfill: uma linha por perfil existente, apontando para a WAP, **copiando `profiles.papel` e `profiles.ativo`**. Depois `profiles.papel` e `profiles.ativo` são marcados como **legado** por comentário e deixam de ser lidos — mas **não são derrubados nesta fase** (é a rede de reversão; caem numa entrega PATCH depois de três semanas verdes).
- **`operador_filiais` ganha `(empresa_id, membro_id)`** ao lado de `usuario_id`, com backfill; a PK passa a `(empresa_id, membro_id, filial_id)`. O vínculo de escrita deixa de ser por pessoa e passa a ser por membership.
- **`public.plataforma_admins(profile_id)`** e `e_plataforma()` — que **não aceita parâmetro** (responde só sobre o próprio chamador, e por isso não há o que vazar). Ata: isto é o que o cargo `dev` já faz, mas passa a estar declarado. **A `/dev` não vira `/plataforma`; ela ganha um andar acima.** Isso também resolve a armadilha do NULL: a conta de plataforma fica **fora** de `membros`, e por isso não entra no denominador de `existe_outro_admin_ativo`.
- **As quatro funções de conjunto especificadas na F59**, todas `language sql stable security definer set search_path`, sem parâmetro, com `revoke … from public, anon` + `grant execute to authenticated`:
  `empresas_do_membro()`, `empresas_de_escrita()`, `empresas_de_admin()`, `unidades_de_escrita()`.
  Elas leem `membros` e **precisam ser `security definer`**: a policy de `membros` vai chamá-las e elas leem `membros` — se fossem `invoker`, o Postgres abortaria com *"infinite recursion detected in policy for relation membros"*. **Corolário obrigatório na ata: nenhuma tabela desta virada usa `force row level security`** — isso aplicaria RLS ao próprio dono e reintroduziria a recursão. (A regra já está em `MATRIZ-REGRAS.md` desde a F48; aqui ela ganha um segundo motivo.)
- **Por que membership e não claim no JWT**, registrado em ata: conferir contra a tabela a cada request é o que faz a revogação valer no request **seguinte**. Uma claim no JWT só mudaria na próxima renovação do token — uma janela de acesso indevido que um produto multiempresa não pode ter. A otimização por claim fica no §8, como pós-piloto, e depende de conferir no painel se o projeto Free oferece as chaves assimétricas necessárias.
- **`papel_atual()` continua existindo e continua sem parâmetro**, mas passa a ler de `membros`. Com uma empresa só e uma linha por perfil, o comportamento é **byte a byte o de hoje**. Ela ganha `p_empresa uuid` na F67, quando as RPCs passarem a receber a empresa; até lá é a ponte que mantém as 54 policies e os 199 call-sites intactos.
- **`scripts/seed.ts` semeia DUAS empresas fictícias**, com slugs de filial repetidos entre elas de propósito, patrimônio compartilhado e máscaras diferentes. **E cobre as seis tabelas que hoje ficam de fora** — hoje ele insere em 11 (`anotacoes`, `ativos`, `colaboradores`, `eventos_admin`, `filiais`, `itens`, `lancamentos_item`, `movimentacoes`, `operador_filiais`, `profiles`, `tipos_item`) e deixa sem fixture justamente **`senhas_acesso`** (a porta pública, o pior defeito possível), **`termos_gerados`** (o documento assinado com nome de pessoa), **`relatorios_gerados`** (snapshots congelados com PII), `kits_modelos`, `import_logs` e `pendencias_item`. Sem elas, o `assert_zero_de` do roteiro encontra universo vazio e ou reprova a virada inteira (virando alarme desligado) ou passa verde mentindo exatamente sobre as três tabelas que mais importam.
- **`supabase/tests/isolamento_tenant.sql` completado** — o esqueleto da F48 ganha os cenários A↔B: contagem nas duas direções; toda recusa de escrita provada duas vezes; FK composta provada com o par simétrico; `set local role authenticated` + `set_config('request.jwt.claims', …)` em todo cenário (o papel `postgres` tem `bypassrls` e testar com ele não prova nada sobre policy); e o passo de varredura iterando sobre o **catálogo**, nunca sobre lista de 20 nomes — `eventos_admin` é exatamente a tabela que uma lista à mão esqueceria.

**Não entra.** `empresa_id` em tabela de negócio. Qualquer policy. Qualquer UI. Derrubar `profiles.papel`.

**Entregas.** Migrations `0141`–`0144`, `scripts/seed.ts`, `scripts/seed.test.ts`, `supabase/tests/isolamento_tenant.sql`, `database.ts`.

**Pronto quando.** `isolamento_tenant.sql` verde com duas empresas fictícias no CI, incluindo as seis tabelas novas do seed; `empresas_do_membro()` devolve `[wap]` para todo perfil de produção; `papel_atual()` devolve para cada perfil de produção **exatamente** o que devolvia antes (roteiro de comparação obrigatório); nada na UI mudou.

**Trava.** O roteiro de isolamento + `seed.test.ts`: `EMPRESAS.length >= 2`, ao menos um slug de filial repetido entre elas, ao menos um patrimônio nas duas, e cobertura mínima das 17 tabelas de negócio — **um seed que "conserta" as colisões por acidente é um seed que parou de testar isolamento, e isso acontece calado.** Mais a asserção de catálogo de que nenhuma policy e nenhuma função lê `profiles.papel`.

**Dependências.** F59 (a forma do predicado escrita e travada), F47.

**Risco.** O maior da virada. Mover o cargo é mexer no mecanismo de autorização de um sistema em uso diário. **Mitigação:** `profiles.papel` permanece preenchido e íntegro (rede de reversão); o roteiro de comparação prova equivalência perfil a perfil antes do apply; ensaio no projeto de ensaio; uma mutação no injetor por função de autorização reescrita.

**Reversão.** `create or replace` de `papel_atual()` lendo `profiles` de volta, `drop table membros cascade`, `drop table empresas cascade`. `profiles.papel` nunca foi tocado.

**Repouso.** Perfeito e indefinido — desde que `profiles.papel` continue de pé.

*(Nota F62, 22/09/2026: executada pela ordem [`prompts/F62-raiz-do-tenant-e-cargo-por-empresa-ultracode.md`](prompts/F62-raiz-do-tenant-e-cargo-por-empresa-ultracode.md),
migrations `0152`–`0158` (não `0141`–`0144`). **Os desvios medidos:** as policies vivas são **61** (53 em `public` + 8
em Storage), não 54, e **nenhuma** mudou — a ponte manteve `papel_atual()` sem parâmetro; das cinco funções que a
ficha nomeia, três só derivam de `papel_atual()` e não foram reescritas — quem lê o cargo são **nove funções SQL**, as
**cinco RPCs** de conta e `handle_new_user`; são **94** funções vivas, não 101; e a previsão de `42P17` com `force` não
vale nos nossos bancos (o dono tem BYPASSRLS — a proibição fica, pelo motivo certo; MATRIZ, emenda F62 da R-ACC-29).
**As quatro decisões do Johnny** estenderam a ficha: (i) `filiais.empresa_id` nasceu aqui, `not null` com default
constante na WAP até a F64 — e `operador_filiais` ganhou `empresa_id`/`membro_id` com as FKs compostas; (ii) as
contas dev têm membership como todo mundo (a conta de plataforma NÃO ficou fora de `membros`: a trava do último
administrador continua contando quem contava) e estão também em `plataforma_admins`, um retrato sem consumidor;
(iii) `profiles.papel`/`ativo` congelados, com rollback que copia de volta primeiro
(`supabase/rollback/F62-*`); (iv) o seed só trocou a linha do cargo — as duas empresas fictícias e a cobertura das
seis tabelas ficaram para a **F65** (ver a nota lá). O roteiro `isolamento_tenant.sql` ganhou os cenários A↔B com
duas empresas fictícias montadas pelo próprio roteiro. Regras novas: MATRIZ R-ACC-77 a R-ACC-84; ADR-002 §15.)*

---

### F63 — `empresa_id` no acervo (lote 1)

**Objetivo.** Acrescentar a coluna às 8 tabelas de acervo, preenchida e não usada — e criar a disciplina de backup de migração.

**A armadilha que esta fase evita, e que é fácil de escrever errado.** A receita ingênua é `add column … default` → **`update` de backfill** → `set not null`. O `update` **aborta em 42501 na primeira linha** de `movimentacoes` e `lancamentos_item`: `guarda_acervo` (`0081`) é `before insert or update or delete`, `for each row`, e recusa todo UPDATE **inclusive para o service role**. E abrir a janela `estoque.dev_destrutivo` para um backfill de rotina **desarma a imutabilidade de todo o acervo dentro da transação** — usar a válvula que a F23 criou para exclusão deliberada como ferramenta de migração normaliza o mecanismo mais perigoso do banco.

> **A resposta certa é que o backfill é desnecessário.** `add column empresa_id uuid ... default '<wap>'` com default **constante** preenche todas as linhas existentes sem reescrever tupla e sem disparar trigger (PG 11+). O `update` não deve ser escrito. Isto precisa estar em letras grandes na ordem de serviço, porque um executor lendo "backfill em lote" vai escrever o UPDATE.

**Entra.**

- `ativos`, `movimentacoes`, `lancamentos_item`, `pendencias_item`, `anotacoes`, `termos_gerados`, `colaboradores`, `itens`: `add column empresa_id uuid references public.empresas(id) not null default '<wap>'` → `set not null` (já satisfeito) → **`drop default`**. O default é a rede da migração, não do produto; deixá-lo é como um cliente novo herda a WAP em silêncio. Três a quatro tabelas por migration.
- **`public.backups_migration`** (RLS ligada, ZERO policy, `revoke all … from anon, authenticated, service_role` — molde de `public.ambiente`, `0090:53-56`), e o par de backup obrigatório em toda migration que **de fato** altere dado: o par `(id, valor_anterior)`, **não** a linha inteira — `to_jsonb` de 1.615 ativos numa linha só são 1 a 2 MB num banco Free de 500 MB.
- **`scripts/db/classificar-migration.mjs`** e o cabeçalho `-- classe: ADITIVA | DESTRUTIVA | BACKFILL` obrigatório. O parser remove comentários **antes** de procurar delimitadores `$$`, e remove corpos de função antes de classificar. Isso pega a classe que o gate de hoje não vê: **o `update` de topo**. A `0111` é a prova — passa reto pelo classificador (que olha `delete`) e pela `guarda_acervo` (cujo trigger em `ativos` é `before delete` apenas), e ela dependia de uma função criada na migration imediatamente anterior, nunca exercitada contra dado real; polaridade invertida teria zerado o detentor de todo o acervo.

**Não entra.** FK composta (F65); policy (F66); qualquer leitura da coluna.

**Entregas.** Migrations `0145`–`0147`, `scripts/db/classificar-migration.mjs`, `src/lib/validators/migrations-backfill.test.ts`, `database.ts`.

**Pronto quando.** `count(*) = count(empresa_id)` nas 8 tabelas; nenhuma das migrations contém `update public.movimentacoes` nem abre a janela destrutiva; `isolamento_tenant.sql` verde; contagens antes/depois na ata.

**Trava.** Migration de classe `BACKFILL` sem bloco de backup reprova; o literal `migration` no INSERT do backup tem de ser **exatamente** o nome do arquivo (o erro mais provável é copiar o bloco e esquecer de trocar o nome, o que faria o rollback restaurar as linhas de outra migration); o `where` do backup tem de aparecer **byte a byte** no comando seguinte; e uma asserção que **reprova `update` sobre `movimentacoes`/`lancamentos_item` em qualquer migration** que não declare classe DESTRUTIVA com justificativa nomeada.

**Dependências.** F62.

**Risco.** `set not null` toma ACCESS EXCLUSIVE. Mitigação: `add constraint … check (empresa_id is not null) not valid` → `validate constraint` → `set not null` (então instantâneo). Volumes atuais tornam isso quase acadêmico, mas o padrão fica escrito.

**Reversão.** `drop column`.

**Repouso.** Perfeito e indefinido.

*(Nota F63, 23/09/2026: executada pela ordem [`prompts/F63-empresa-no-acervo-e-backup-de-migracao-ultracode.md`](prompts/F63-empresa-no-acervo-e-backup-de-migracao-ultracode.md),
plano [`PLAN-F63.md`](PLAN-F63.md), migrations `0159`–`0161` (não `0145`–`0147`). **A decisão do Johnny** mudou a ficha
num ponto: **o default `public.empresa_legada()` das oito FICA até a F67** (ver a ficha da F67) — o `drop default` "logo
depois do `not null`" da decisão 2 do §1 e desta ficha foi adiado, com o orçamento medido. **Os desvios medidos:** o
default é a FUNÇÃO, não o literal `'<wap>'` (fonte única, decisão 3 da F62); não há `set not null` separado (o `not null`
vem no próprio `add column`), e a mitigação do ACCESS EXCLUSIVE por `check … not valid` não se aplica — o que entrou foi
`lock_timeout` de 2 s; em `ativos` o `update` ingênuo NÃO aborta (a guarda é só BEFORE DELETE) — reescreve em silêncio,
e a prova de que não houve é o `relfilenode` + o md5 de `(id, xmin)` antes × depois; a guarda de topo que já existia
(F51) é MAIS forte que a trava desta ficha, e ficou sem válvula (a exceção por classe DESTRUTIVA a afrouxaria), agora
vendo dentro de `do`, com a `0133` como única exceção nominal; a `0156` e a `0158` declaram ADITIVA e executam BACKFILL
(censo, não se editam); o ensaio tem `anotacoes` e `colaboradores` vazias. **Regras novas:** MATRIZ R-ACC-85 a R-ACC-90;
ADR-003, emenda F63; RUNBOOK, "A disciplina de backup de migração".)*

---

### F64 — `empresa_id` no vocabulário e na infra (lote 2)

**Objetivo.** O mesmo para as 12 tabelas restantes, com as decisões que só elas exigem.

**Entra.**

- `filiais`, `tipos_item`, `motivos`, `kits_modelos`, `senhas_acesso`, `eventos_admin`, `import_logs`, `relatorios_gerados`, `senha_tentativas`, `operador_filiais` (já feito na F62), `ambiente` (com decisão explícita: é infra, não negócio, e continua global).
- **`senhas_acesso.empresa_id` é o item crítico do lote.** Hoje a senha não tem escopo nem no banco nem no tipo, e `entrarComSenha` faz varredura linear com scrypt sobre TODAS as senhas ativas do sistema, com o rate-limit falhando **ABERTO** (`const { data: excedeu } = await admin.rpc(...)` — o `error` é descartado e `null` é falsy). A coluna entra aqui, a rota entra na F68, e **o `error` descartado é corrigido agora**.
- **`eventos_admin.empresa_id` preenchido na ORIGEM** por `src/lib/auditoria-registro.ts` — trilha nova nasce escopada, trilha velha fica com o default. Backfill de escopo em trilha imutável é bem mais caro que default na origem.
- **`motivos` tem PK natural** (`codigo text primary key`) referenciada por FK em `movimentacoes`: **trocar a chave e a FK juntas, na mesma migration**. Errar ali não dá mensagem de UNIQUE — dá recusa de INSERT na tabela mais quente do sistema.
- **`kits_modelos.payload` guarda o código do motivo como TEXTO LIVRE dentro do jsonb** (`0043:40`), sem FK. FK composta **não alcança jsonb**, então o kit fica de fora da integridade estrutural por construção: um kit da empresa A com `motivo: 'troca'` sobreviveria à virada apontando para nada, ou para o motivo homônimo de outra empresa. Correção nesta fase: validação no `insert`/`update` do kit conferindo que o `motivo` do payload existe **na empresa do kit**, mais checagem nova em `dev_checagens_integridade()` para kits com motivo órfão.

*(Nota F62, 22/09/2026: `filiais` e `operador_filiais` **já ganharam** `empresa_id` na F62 (decisão i do Johnny) —
`filiais.empresa_id not null default public.empresa_legada()`, com `unique (empresa_id, id)`; `operador_filiais` com
`empresa_id`/`membro_id` e FKs compostas. O que sobra aqui para as duas é **tirar o default** (a empresa passa a vir
de quem cria a filial) e, com ele, a ponte de `papel_atual()` e `EMPRESA_LEGADA_ID` no app.)*

*(Nota F63, 23/09/2026: **a lista acima está incompleta** — `k_negocio` tem mais QUATRO tabelas que precisam da chave
de recorte e não aparecem aqui: as do vocabulário do import da F56, `import_prefixos_patrimonio`,
`import_termos_categoria`, `import_termos_estado` e `unidades_apelidos` (o De→Para de UMA empresa é dado dela). Medido
pelo aviso de pendência do bloco 5 de `catalogo_policies.sql`: são **11** as tabelas de negócio ainda sem `empresa_id`
depois da F63 — as sete de negócio da lista acima (`tipos_item`, `motivos`, `kits_modelos`, `senhas_acesso`,
`eventos_admin`, `import_logs`, `relatorios_gerados`; `filiais` e `operador_filiais` a F62 já fez, e `senha_tentativas`
e `ambiente` são infra) e as quatro do import. A
trava do lote 1 (15b/15c) já cobre a forma da coluna em toda tabela de negócio que a tiver. **A pergunta aberta, para
decidir no começo desta fase:** o default das tabelas daqui (e o de `filiais`, que a F62 prometeu tirar nesta fase)
segue a régua que o Johnny deu às oito do acervo — `public.empresa_legada()` até a F67, quando a escrita recebe a
empresa — ou cai aqui, com os escritores de cada uma informando a empresa?)*

*(Nota F64, 23/09/2026: executada pela ordem [`prompts/F64-empresa-no-vocabulario-e-na-infra-ultracode.md`](prompts/F64-empresa-no-vocabulario-e-na-infra-ultracode.md),
plano [`PLAN-F64.md`](PLAN-F64.md), migrations `0162`–`0164` (não `0148`–`0150`). **As onze tabelas** (não doze —
faltavam as quatro do vocabulário do import; `filiais`/`operador_filiais` a F62 já fez; `senha_tentativas` e
`ambiente` ficam em `k_infra`, com o motivo) ganharam `empresa_id uuid not null default public.empresa_legada()
references empresas (id)` SEM `update` — e ali nenhum gatilho barraria o `update` ingênuo: a prova é o `xmin`, pela PK
LIDA DO CATÁLOGO (quatro das onze não têm `id`). As 20 de `k_negocio` têm a chave, e a pendência REPROVA (15f).
**As três decisões do Johnny** mudaram a ficha: (1) o default das onze e o de `filiais` FICAM até a F67 — o
*"`eventos_admin` na origem"* e o fim do default de `filiais` foram para a F67; (2) a troca da PK de `motivos` e da FK
de `movimentacoes`, e as PKs naturais do vocabulário do import, foram para a F65 — nenhuma constraint existente mudou;
(3) o rate-limit falha FECHADO (reverte a X4). **O kit** é validado NO BANCO (gatilho `kits_modelos_motivo_da_empresa`,
que confere a ENTRADA na orfandade — desativar um órfão continua possível), com a 13ª checagem `kit_motivo_orfao`;
as duas leituras de `empresa_id` que isso exige são as exceções nominais de `k_leitura_integridade`. **A máscara do
patrimônio** mora em `import_prefixos_patrimonio`, agora por empresa — não nasceu `empresas.patrimonio_prefixo`.
**Regras novas:** MATRIZ R-ACC-91 a R-ACC-97; ADR-003, emenda F64; RUNBOOK, Anexo F64.)*

**Não entra.** Trocar as UNIQUE globais (F65).

**Entregas.** Migrations `0148`–`0150`, `src/lib/auditoria-registro.ts`, `src/lib/actions/senhas.ts`, `src/lib/actions/kits.ts`, `database.ts`.

**Pronto quando.** As 20 tabelas têm `empresa_id not null` (ou estão na lista de infra nomeada e justificada); a asserção de catálogo passa; nenhum kit tem motivo órfão.

**Trava.** A varredura de catálogo "toda tabela de negócio tem `empresa_id not null`, com lista de infra nomeada e justificada" + a checagem de kit órfão.

**Dependências.** F63.

**Risco.** A PK de `motivos`. Mitigação: ensaio no projeto de ensaio; a migration inteira em uma transação.

**Reversão.** `drop column`; para `motivos`, o par de migrations reverso, documentado.

---

### F65 — Integridade estrutural do tenant

**Objetivo.** Montar a camada que **sobrevive à falha da RLS** — a que faz o banco recusar dado cruzado mesmo sem policy nenhuma.

**Entra.**

- `unique (empresa_id, id)` nas ~11 tabelas que podem ser pai. Parece redundante e não é: sem ele o Postgres **nem aceita** a FK composta.
- **FK compostas** em toda relação filha: `ativos` (unidade, tipo, colaborador, antecessor), `movimentacoes` (ativo, motivo, colaborador, unidade, unidade_destino, estorno), `lancamentos_item`, `pendencias_item`, `operador_filiais`, `membros`, `termos_gerados`, `anotacoes`.
- **UNIQUEs por empresa.** As que de fato quebram: `colaboradores.nome_chave`, `itens.nome_chave`, `itens (lower(nome))`, `kits_modelos (lower(nome))`, `tipos_item.slug`, `filiais.slug`, `motivos.codigo`. Os dois índices de `ativos` **já carregam `filial_id` desde a `0091`** e são implicitamente por-tenant — não precisam ser recriados. **Preservar os nomes dos índices**: `src/lib/actions/erros.ts` casa o 23505 pelo NOME da constraint para traduzir a violação em pt-BR, e renomear mata a tradução em silêncio (a armadilha que a `0091:61-65` já registrou).
- **O unique do snapshot.** `relatorios_gerados (periodo_de, periodo_ate, coalesce(filial_id,-1), versao)` ganha `empresa_id`. Sem isso, a partir da segunda empresa só a PRIMEIRA a gerar o consolidado da semana consegue; todas as outras levam "Outra pessoa gerou este mesmo período" quando ninguém da empresa delas gerou nada, **para sempre**, sem nada nos logs. Criar o índice novo **antes** de derrubar o antigo; manter o `-1` (ele não é o defeito); e **`chaveVersao` (a trava criada na F57) ganha `empresa_id` no mesmo commit**, junto com o casamento por nome de índice em `versao-snapshot.ts:43`.
- **Índices de lista liderados por `empresa_id`:** `mov_created_idx`, `movimentacoes_ordem_lista_idx`, `lanc_item_created_idx`, `eventos_admin_quando_idx`, `import_logs_created_idx`, `(empresa_id, ordem)` em `movimentacoes`, e o `(empresa_id, updated_at desc, id asc)` que `/ativos` nunca teve (o p95 dela é 1.037 ms contra mediana de 369 — o Sort sem índice a frio). O antigo cai no MESMO commit. `create index concurrently` onde possível.
- **`guarda_empresa()`** — trigger `before update` recusando `new.empresa_id is distinct from old.empresa_id` com 42501, em `ativos`, `pendencias_item`, `colaboradores` e `itens` (`movimentacoes`/`lancamentos_item` já são cobertas por `guarda_acervo`). **Sem exceção para a janela `estoque.dev_destrutivo`** — mudar o tenant de um ativo não é operação legítima nem para o dev; é a definição do defeito. É a **única** defesa que segura `aplicar_movimentacao`, que é `security definer` e ignora policy — e é ela que impede o único caminho do sistema que move um ativo de escopo (a transferência, cujo `filial_destino_id` vem do formulário) de virar teleporte cross-tenant com histórico junto.
- `ativos.empresa_id` **não pode** ser coluna gerada nem derivada de `filial_id`; senão a transferência continua movendo o tenant em silêncio.
- **As 13 travas advisory.** Duas notas na ata: ids reescalados por empresa fazem `(3,1)` de A colidir com `(3,1)` de B (lentidão intermitente sem erro, diagnosticada como "o Free está ruim"); e `pg_advisory_xact_lock(bigint)` e `(int,int)` são **espaços de lock diferentes** — conversão parcial desliga a exclusão mútua sem erro nenhum. Converter todas atomicamente ou não começar. Decidir aqui o tipo de `itens.id`/`filiais.id` (`smallint`: `generated always as identity` queima números em transação abortada, então o teto efetivo é menor que 32.767 e imprevisível).

*(Nota F62, 22/09/2026 — backlog nomeado vindo da F62, decisão iv do Johnny: **o seed com duas empresas fictícias**,
slugs de filial repetidos entre elas, patrimônio compartilhado, máscaras diferentes e a cobertura das seis tabelas que
o seed não semeia (`senhas_acesso`, `termos_gerados`, `relatorios_gerados`, `kits_modelos`, `import_logs`,
`pendencias_item`), **com a trava** `scripts/seed.test.ts`: `EMPRESAS.length >= 2`, ao menos um slug de filial repetido,
ao menos um patrimônio nas duas, cobertura mínima das tabelas de negócio. Na F62 o seed só grava o cargo em `membros`.
Já feito na F62, e fora desta lista: `unique (empresa_id, id)` em `filiais` e `membros`, e as FKs compostas de
`operador_filiais` (membership e filial da mesma empresa).)*

*(Nota F64, 23/09/2026 — decisão 2 do Johnny: **vieram da F64 para cá** (1) **a troca da PK de `motivos`** de `(codigo)`
para `(empresa_id, codigo)` **junto da FK composta `(empresa_id, motivo)` de `movimentacoes`** — na MESMA migration
(errar ali é recusa de INSERT na tabela mais quente); a FK de hoje é `movimentacoes_motivo_fkey (motivo) references
motivos(codigo)`, e o update do motivo é por `.eq('codigo', …)` (`admin.ts:761-763`), e `rel_por_motivo_filiais`/
`rel_resumo_filiais` juntam por código; (2) **as PKs naturais do vocabulário do import** — `import_prefixos_patrimonio
(prefixo)`, `import_termos_categoria (termo)`, `import_termos_estado (termo)` — para `(empresa_id, …)`; (3) os uniques
globais das onze: `tipos_item.slug`, `kits_modelos_nome_uidx`, `unidades_apelidos_apelido_chave_uidx`. O índice
`eventos_admin_quando_idx` e `import_logs_created_idx` liderados por `empresa_id` já estavam na lista. **O rollback da
F65 roda ANTES do da F64** (`supabase/rollback/F64-desfaz.sql`), e o `f64_rollback.sql` passa a rodá-lo antes do dele.)*

*(Nota F65, 23/09/2026: executada pela ordem [`prompts/F65-integridade-estrutural-do-tenant-ultracode.md`](prompts/F65-integridade-estrutural-do-tenant-ultracode.md),
plano [`PLAN-F65.md`](PLAN-F65.md), migrations `0165`–`0174` (não `0151`–`0155`). **Os desvios medidos** (fatos da
ordem, remedidos): os pais são **sete** (`ativos`, `movimentacoes`, `pendencias_item`, `lancamentos_item`,
`colaboradores`, `itens`, `tipos_item`) mais `filiais` (F62) e `motivos` (pela PK), não "~11"; as FKs entre tabelas de
negócio são **23** exatas — `ativos` tem duas (não quatro: `categoria` é enum, `colaborador_atual` é texto),
`termos_gerados` não tem nenhuma (os ids são `uuid[]` — no lugar da FK, o gatilho de coerência
`termos_gerados_ids_da_empresa`), e `operador_filiais`/`membros` a F62 já fez; `pendencias_item_movimentacao_id_fkey` é
`deferrable initially deferred` e a composta preservou; os uniques por empresa são **catorze** (os seis da ficha que
existem — `itens (lower(nome))` saiu na `0147` —, mais o snapshot, `unidades_apelidos_apelido_chave_uidx`,
`filiais_nome_chave_uidx`, as três PKs do import e os dois parciais), e seis ficam "por tenant de forma implícita",
nominais; as
travas advisory são **16** chamadas reais em 12 funções (não 13). **A guarda da empresa vale nas 20 tabelas de
negócio** (não só em quatro — decisão 2 do Johnny: derivada do catálogo, sem exceção para a janela, 42501), inclusive
`movimentacoes`/`lancamentos_item`, que a janela destrutiva abre ao UPDATE. **Sem `not valid`**: no `apply_migration`
a migration é uma transação só, e a contagem de violações deu 0 nos dois bancos — as FKs nasceram validadas, uma
varredura cada. **Os ✗ nasceram como `warning`** (vermelhos no PR em rascunho, verdes no commit seguinte), não
`notice`. **O unique global de `colaboradores` saiu em DOIS passos** (o por empresa ao lado, `0172`; o global só depois
do deploy, `0174`) — o `ON CONFLICT (nome_chave)` do app velho não perdeu o árbitro. **Nada converteu**: os ids ficam
globais e as 16 travas advisory ficam como estão (decisão 10 do PLAN-F65; a regra de converter todas numa migration
só fica escrita na ata). **As três decisões do Johnny:** (1) os índices de lista liderados por `empresa_id` foram para
a F66; (2) a guarda em toda tabela de negócio; (3) o seed de duas empresas para o backlog. **Regras novas:** MATRIZ
R-ACC-98 a R-ACC-107; ADR-003, emenda F65; RUNBOOK, Anexo F65.)*

**Não entra.** Policy.

**Entregas.** Migrations `0151`–`0155`, `supabase/tests/{forma_multiempresa,unicidade_por_empresa,imutabilidade_tenant}.sql`, `src/lib/relatorios/versao-snapshot.ts`, `src/lib/queries/gerados.ts`, `database.ts`.

**Pronto quando.** Duas empresas com filial `matriz` coexistem; o mesmo par patrimônio+service tag em duas empresas coexiste; a mesma empresa não o tem em duas filiais; duas empresas inserem o consolidado do mesmo período e mesma versão e as duas passam; `update ativos set empresa_id = <B>` leva 42501 **inclusive dentro da janela destrutiva aberta**.

**Trava.** `forma_multiempresa.sql` e `unicidade_por_empresa.sql`, **derivados de catálogo** (`pg_index`/`pg_constraint`). Tratar `attnum = 0` explicitamente — dois dos sete uniques são de EXPRESSÃO e `indkey[0] = 0` neles. Emitir os ✗ como `raise notice` até a fase fechar (o CI conta `WARNING`, não `NOTICE`) e trocar para `warning` no commit final: um roteiro permanentemente vermelho torna o job inútil.

**Dependências.** F64.

**Risco.** `add constraint` de FK composta falha se o preenchimento não estiver perfeito. Mitigação: `not valid` → `validate constraint` em passo separado, com contagem de violações medida antes.

**Reversão.** `drop constraint` / `drop index`, com os antigos escritos na própria migration.

---

### F66 — As policies ganham o recorte, em conjunção

**Objetivo.** Escrever o predicado de tenant nas 54 policies vivas **sem** remover o piso — de forma que a mudança seja logicamente inerte hoje e provada antes de valer.

**Entra.**

- Cada policy ganha, **em conjunção**: `and empresa_id = any (array (select public.empresas_do_membro()))`. Forma içada, uma avaliação por statement. **Nunca `e_membro(empresa_id)`** — `policies-initplan.test.ts` (F59) já barra. As policies de escrita passam a consumir `unidades_de_escrita()` na mesma forma. *(Nota F59: `unidades_de_escrita()` devolve PARES, que não cabem em `= any (array …)` de uma coluna — a forma é `(empresa_id, filial_id) in (select u.empresa_id, u.filial_id from public.unidades_de_escrita() u)`, R-ACC-68.)*
- **`to authenticated` em todas as policies** — a própria doc do Supabase mostra que o `TO` sozinho elimina o custo de avaliação para `anon`.
- Três lotes (acervo, vocabulário, infra), com `isolamento_tenant.sql` verde entre eles.
- `catalogo_policies.sql` (F48) passa a exigir que toda policy sobre tabela de negócio cite `empresa_id`, e congela a linha de base nova.
- `isolamento_tenant.sql` ganha a bateria completa de LEITURA nas duas direções — e agora ela **pode** falhar de verdade.
- Uma mutação nova no injetor por classe de policy, incluindo a quebra cross-tenant clássica ("a guarda confere o papel e esquece o tenant").
- **`eventos_admin`** entra junto e merece nota: desde a F23 ela guarda backups jsonb do acervo apagado, é lida por `e_admin()` sem escopo, é insert-only sem policy de escrita (não existe caminho de expurgo por dentro do modelo), e `alvo` guarda e-mail de convidado. Considerar mandar o jsonb volumoso para o bucket (como o reset já faz acima de 25 registros) e deixar só o ponteiro — isso a devolve a metadado e faz o recorte proteger menos superfície.
- **O comprimento vira regra do banco, não só do Zod.** Há 9 CHECK em 126 migrations contra 61 `.max()` nos validators, e **quatro caminhos de escrita que não passam por Zod nenhum** (a RPC do import com jsonb cru, a Zona destrutiva, os ~30 `createAdminClient()`, os scripts). Em banco compartilhado isso é o vizinho barulhento: um cliente enche 500 MB e derruba todos. CHECK de comprimento nas colunas de texto livre das tabelas de negócio, com os tetos derivados dos `.max()` que já existem.
- *(Nota F65, 23/09/2026 — **OS ÍNDICES DE LISTA**, decisão 1 do Johnny: vieram da F65 para cá, porque é aqui que alguém
  passa a LER por empresa.)* `mov_created_idx`, `movimentacoes_ordem_lista_idx`, `lanc_item_created_idx`,
  `eventos_admin_quando_idx`, `import_logs_created_idx`, o `(empresa_id, ordem)` de `movimentacoes` e o `(empresa_id,
  updated_at desc, id asc)` que `/ativos` nunca teve — liderados por `empresa_id`, o antigo caindo no MESMO commit. **A
  medição que esta fase precisa fazer antes**: o `EXPLAIN (ANALYZE, BUFFERS)` das listas com o predicado da policy nova
  (`empresa_id = any (array (select …))`), antes × depois do índice, nos dois bancos; o p95 de `/ativos` contra a linha
  de base da F59 (1.037 ms a frio); e o `create index` comum (o `concurrently` não roda no `apply_migration`, que é uma
  transação — RUNBOOK, Anexo F65). As chaves naturais que só a F65 tornou por empresa (`slug`, `nome_chave`, `codigo`,
  o vocabulário do import) já têm `empresa_id` na FRENTE do unique — o prefixo que o recorte usa.
- *(Nota F65 — **O JOIN POR CÓDIGO DAS `rel_*`**.)* `rel_por_motivo_filiais` e `rel_resumo_filiais` (`0143`) juntam
  `left join motivos mo on mo.codigo = m.motivo`: com a PK de `motivos` por empresa (`0168`), duas empresas com o mesmo
  código duplicariam a linha do relatório. Quando a leitura recortar, o join ganha `and mo.empresa_id = m.empresa_id` —
  a FK composta `movimentacoes_motivo_fkey` já garante que o par existe.

*(Nota F66, 24/09/2026: executada pela ordem [`prompts/F66-policies-ganham-o-recorte-ultracode.md`](prompts/F66-policies-ganham-o-recorte-ultracode.md),
plano [`PLAN-F66.md`](PLAN-F66.md), migrations `0175`–`0179` (não `0156`–`0159`). **O que entrou:** as **51**
policies de `public` cuja tabela tem `empresa_id` (não 54: as outras três moram em tabela SEM a coluna — `profiles` ×2,
F69, e o backup `_bkp_relatorios_gerados_f6a`, permanente; lista nominal `k_recorte_excecoes`) ganharam o termo com a
função da CLASSE (não `empresas_do_membro()` em todas): leitura pelo piso → `empresas_do_membro()`; escrita →
`empresas_de_escrita()`; cargo → `empresas_de_admin()` — o admin da A que só consulta a B não administra a B. As seis de
escrita por unidade viraram a forma de PARES (decisão 2 do Johnny, provada conta a conta nos dois bancos). Quatro lotes
por família (não três), por causa do ACCESS EXCLUSIVE do `alter policy` numa transação só. A trava lê a ÁRVORE da policy
(o bloco 6 de `catalogo_policies.sql`), não o texto; `isolamento_tenant.sql` ganhou a bateria de leitura nas duas
direções (seções 10 e 11). `rel_por_motivo_filiais`/`rel_resumo_filiais` juntam pelo par (`0179`). Oito mutações novas
(teto 151). **O que NÃO entrou, e para onde foi:** **os índices de lista** — medidos (PLAN-F66 §3): sob o `= any` de um
`InitPlan` o planner ignora o candidato liderado por `empresa_id` ou o usa sem ganho, e derrubar o antigo põe Sort
completo em 4 das 5 listas; vão para a **F70**, que põe a empresa como IGUALDADE. **O CHECK de comprimento** — decisão 1
do Johnny: virou a **F66B** (a ficha abaixo, com o censo). **`eventos_admin`** não mudou de forma (decisão 3 do Johnny):
só a leitura ganhou o recorte; o jsonb continua na tabela (102 linhas, 4.946 bytes a maior, 110.769 bytes a soma, nenhuma
acima de 8 kB). **Regras novas:** MATRIZ R-ACC-108 a R-ACC-116; ADR-001 e ADR-002 (§16), emendas F66; RUNBOOK, Anexo F66.)*

**Não entra.** Remover o piso (F72). Storage e definer (F67). Escrita por tenant (F67).

**Entregas.** Migrations `0156`–`0159`, `supabase/tests/{catalogo_policies,isolamento_tenant}.sql`, `scripts/db/run-mutation-tests.mjs`.

**Pronto quando.** `isolamento_tenant.sql` verde nas duas direções para LEITURA; **nada mudou para a WAP** (smoke verde); o TTFB medido não regride mais que 15 % contra a linha de base da F59.

**Trava.** `catalogo_policies.sql` + `policies-initplan.test.ts`.

**Dependências.** F65.

**Risco.** 54 policies é muito para um commit. Mitigação: três lotes, roteiro verde entre eles, cada lote reversível por `alter policy`.

**Reversão.** `alter policy` de volta, por lote.

**Repouso.** Perfeito. O sistema fica com RLS de tenant escrita, medida e provada, e o piso ainda aberto — seguro indefinidamente.

---

### F66B — O comprimento vira regra do banco

*(Ficha escrita pela F66, 24/09/2026 — decisão 1 do Johnny: o CHECK de comprimento saiu da F66 para uma fase própria. O
prompt dela sai em outra conversa. O censo abaixo foi MEDIDO nos dois bancos pelo catálogo e por `max(char_length)`:
só nomes de objeto e números saíram de consulta nenhuma.)*

*(Nota F66B, 12/11/2026: executada pela ordem [`prompts/F66B-comprimento-vira-regra-do-banco-ultracode.md`](prompts/F66B-comprimento-vira-regra-do-banco-ultracode.md),
plano [`PLAN-F66B.md`](PLAN-F66B.md), migrations `0181`–`0184` (quatro lotes por família, na ordem de lock das
`0175`–`0178`), versão `1.72.0`. **O que entrou:** as **65** colunas `text` das 20 (o universo lido do catálogo; o
`text[]` `movimentacoes.itens_faltantes` e os `jsonb` fora, declarados) ganharam `CHECK (char_length(<col>) <= <teto>)`
validado, `<tabela>_<coluna>_tamanho`, com o teto ≥ todo caminho que grava na coluna e ≥ o vivo nos dois bancos (a
tabela-verdade coluna × caminho, PLAN §2), de uma FONTE ÚNICA (`src/lib/validators/tetos-coluna.ts`) que alimenta as
migrations, a trava de mesa, o bloco de contagem e a frase pt-BR do `23514`. **Os desvios medidos:** (1) as duas
constraints de comprimento que já existiam limitam só o valor APARADO — não viraram exceção; `anotacoes.texto` ganhou
`anotacoes_texto_tamanho` e `unidades_apelidos.apelido` o nome alternativo `unidades_apelidos_apelido_bruto_tamanho`; (2)
as chaves derivadas crescem até **3×** (não 2×; não há `unaccent`): teto 3× a origem, provado no PG 17; (3) "uma coluna,
vários tetos" é pior que a ficha dizia — várias telas gravam SEM `.max()` (compra, devolução, ficha, movimentação): o
banco passa a ser o limite delas, e pôr o `.max()` é backlog (nenhum teto de tela muda — só os dois ajustes da ficha);
(4) a validação por linha do import já existia (F56) e não tinha buraco — o import não mudou, a cobertura virou teste
campo a campo; (5) o ensaio tem `setor` com 84 (o seed), acima dos 80 do import — o teto do setor do movimento é 120. **O
que NÃO entrou:** o apply nos bancos vivos — o conector da Supabase esteve ligado a outra conta durante toda a run; o PR
ficou aberto, sem merge, com o caminho B no topo do relatório. **Regras novas:** MATRIZ R-ACC-118 a R-ACC-123; ADR-003,
emenda F66B; RUNBOOK, Anexo F66B.)*

**Objetivo.** Fazer o banco recusar texto maior que o teto de cada coluna de texto livre das tabelas de negócio — em banco
compartilhado, um cliente que grava 500 MB de observação derruba todos, e o Zod só guarda quem passa pela Server Action.

**O censo (24/09/2026).**

- **CHECK em `public`: 36** (a mesma lista, byte a byte, nos dois bancos). **Sete** citam comprimento (não nove, como a
  ficha antiga): `anotacao_texto_len` (≤ 2.000), `unidades_apelidos_apelido_tamanho` (≤ 80), três de `empresas` (nome ≤ 80,
  razão social ≤ 200, slug ≤ 40 — fora das 20 de negócio) e dois que só exigem "não vazio" (`lanc_item_ajuste_obs`,
  `lanc_item_chamado`). **Só cinco têm máximo de verdade; nas 20 de negócio, só dois.**
- **65 colunas de texto** nas 20 tabelas de negócio (e 7 `jsonb` à parte). O maior valor medido em produção, por coluna,
  está abaixo de 200 caracteres em 64 delas; a exceção é `relatorios_gerados.observacao` (505). As maiores depois dela:
  `lancamentos_item.observacao` 184, `senhas_acesso.hash` 168 (saída do scrypt), `movimentacoes.observacao` 162.
- **`.max(` do Zod: 79 em 16 arquivos** de `src/lib/validators` (80 em 17 pelo grep literal: um é `Math.max(` num teste),
  mais os de fora da pasta: `actions/relatorios.ts:35` (observação ≤ 2.000) e o plano do import (`LIMITES_CAMPO_PLANO`,
  `src/lib/import/limites.ts`). **Nenhuma coluna com teto Zod tem linha acima dele em produção** (o máximo medido de cada
  uma é ≤ o teto).
- **Colunas SEM teto Zod**, com o máximo medido (os candidatos a teto derivado): em `ativos`, `marca` 8, `modelo` 18,
  `service_tag` 24 (na compra), `hostname` 14, `memoria` 25, `armazenamento` 21, `processador` 28, `fornecedor` 10,
  `colaborador_atual` 64, `setor_atual` 45, `pendencia` 38, `origem` 10, `patrimonio`/`patrimonio_original` 11;
  `movimentacoes.motivo` 24, `colaborador` 64, `setor` 45, `chamado` 28; `eventos_admin.acao` 26, `alvo` 36;
  `filiais.slug` 14; `tipos_item.slug` 15; `motivos.codigo` 24 (a EDIÇÃO não tem `.max()`, a criação tem 40); os
  derivados por gatilho (`*_chave`), o vocabulário do import e os caminhos gerados no servidor (`arquivo_path`,
  `backup_path`, `arquivo_hash`). `ativos.observacoes` tem DOIS tetos Zod (2.000 na ficha, 500 na devolução ao fornecedor).
- **Os caminhos sem Zod, remedidos:** a RPC do import é gateada por Zod NA ACTION (`actions/importar.ts:512`, o plano
  inteiro) — mas a RPC em si é chamável direto pelo PostgREST com um JWT de admin, e aí só a guarda de cargo existe;
  `src/lib/auditoria-registro.ts` é o único write do app genuinamente sem Zod (`eventos_admin`); `createAdminClient()`
  aparece 83 vezes em 20 arquivos; os `scripts/**` rodam fora do app por construção.
- **O import aborta INTEIRO** se um CHECK disparar numa linha: `import_criar_ativos` (`0131:358-404`) insere sem
  `savepoint` por linha, dentro de `importar_ativos_substituir` (`0140:553-560`) — uma linha longa desfaz a filial toda,
  inclusive a limpeza que veio antes. Não há rejeição individual.

**Entra.**

- CHECK `char_length(<col>) <= <teto>` nas colunas de texto livre das 20 tabelas, com o teto DERIVADO do `.max()` que já
  existe (onde existe), e da medição com folga documentada onde não existe — nunca um teto abaixo do máximo vivo (a contagem
  de violação por coluna, nos dois bancos, é o portão de cada lote).
- **`not valid` → `validate`** só se a contagem não for zero; com zero, validado direto (o `apply_migration` é uma
  transação: separar não encurta lock).
- A validação do import por LINHA antes da RPC (o motor já tem `LIMITES_CAMPO_PLANO`) espelhando os mesmos tetos — a
  recusa tem de acontecer na tela de conferência, não como rollback da filial inteira.
- A frase pt-BR do `23514` por constraint (`CONSTRAINTS_TRADUZIDAS`), com o campo e o teto.
- Unificar o teto de `ativos.observacoes` (dois Zod diferentes) e dar `.max()` à edição de `motivos.codigo`.

**Não entra.** `jsonb` (o tamanho do `detalhe` de `eventos_admin` ficou onde está pela decisão 3 do Johnny na F66); as
colunas de `empresas` (já têm); caminho de expurgo.

**Pronto quando.** Toda coluna de texto livre das 20 tem teto no banco igual ao do Zod (ou derivado com a folga escrita);
uma escrita acima do teto pela RPC do import chamada direto leva `23514`; o import com uma linha longa é recusado na
conferência, antes da RPC; nada mudou para a WAP (0 violação medida antes de cada lote).

**Trava.** Um catálogo novo (`comprimento_por_coluna.sql`) derivado de `pg_attribute`: toda coluna `text` das 20 tem CHECK
de comprimento ou está numa lista nominal com motivo; e o teste de mesa que confere o teto do banco contra o `.max()` do Zod.

**Dependências.** F65 (a forma), F66 (para não ser o lote que mexe em policy e CHECK ao mesmo tempo).

**Risco.** O teto baixo demais recusa o dado legítimo de amanhã. Mitigação: o teto vem do Zod (que já recusa na tela), não
do máximo de hoje; onde não há Zod, folga escrita e ata.

**Reversão.** `alter table … drop constraint`, por lote.

---

### F67 — O cargo por empresa, as `security definer` e as destrutivas

*(Ficha REESCRITA pela F67, 13/11/2026 — executada pela ordem [`prompts/F67-cargo-por-empresa-definer-e-destrutivas-ultracode.md`](prompts/F67-cargo-por-empresa-definer-e-destrutivas-ultracode.md),
plano [`PLAN-F67.md`](PLAN-F67.md), migrations `0185`–`0193`, versão `1.73.0`. A ficha original ("Escrita, definer, Storage e
Realtime por tenant") foi dividida pela decisão 12/11-2 do Johnny: **Storage e Realtime** foram para a [F67B](#f67b--storage-e-realtime-por-empresa)
e **o fim do default `empresa_legada()`** para a [F67C](#f67c--o-fim-do-default-a-escrita-informa-a-empresa). As notas F63,
F64, F65, F66 e F66B que estavam aqui foram redistribuídas — cada uma está no lugar novo, e o ponteiro fica abaixo.)*

**Objetivo.** Tirar o cargo da PONTE (a membership na empresa legada) e pô-lo na empresa de verdade, em todo lugar onde o
banco decide por cargo SEM passar pela RLS: as `security definer`, as RPCs destrutivas, a mesa de conflitos, o import e as
cinco RPCs de conta. E tornar impossível, por construção, o conflito entre empresas e o termo emitido em nome de outra.

**O que entrou (medido — PLAN-F67 §1 a §5).**

- **O cargo por empresa, com nome próprio** (`0185`): `papel_na_empresa(p_empresa)` é a fonte única do cargo NAQUELA
  empresa (empresa nula → NULL; a plataforma responde `dev` em toda empresa que existe — decisões 12/11-3 e 13/11-1, "dev
  sou só eu"); `e_admin_na`, `e_dev_na`, `pode_escrever_na` derivam dela; `pode_escrever_unidade(p_empresa, p_filial)`
  testa **a empresa da filial ANTES do cargo** (o admin da A que informa a filial da B é recusado) e devolve `false` para
  argumento nulo; o ramo do admin não ganha `where f.ativo`. A ficha original dizia "`papel_atual()` ganha `p_empresa`" —
  impossível sem `cascade` nas 60 policies que a citam, ou com uma sobrecarga ambígua: o nome próprio é a decisão 1.
- **O piso** (`0188`): `papel_atual()` sem argumento passa a "o cargo MAIS FORTE entre as memberships ativas" e só existe
  PAREADO numa policy com o recorte do mesmo cargo (a trava Qa/Qb de `cargo_por_empresa.sql`). Reverte a frase "nunca pelo
  cargo mais forte" da `0158` (ADR-002 §17). `e_dev()` saiu na contração.
- **Os consumidores sem par** (`0186`, `0187`): `pode_escrever_filial` responde pela empresa da filial; o resto pela
  legada EXPLÍCITA, com destino escrito (Storage → F67B; `profiles` → F69; observabilidade → decisão 14; o backup da F6A →
  permanente).
- **A F52 por empresa**: `definer_sem_tenant.sql` exige a primitiva POR EMPRESA no corpo (ou a delegação a ela, calculada no
  catálogo) — as guardas no-op ganharam corpo: `mesmo_escopo_de_gestao(p_empresa, alvo)` confere a membership,
  `existe_outro_admin_ativo` conta por empresa (a plataforma conta onde é membro — a ficha dizia "fora do denominador":
  divergência declarada pela 12/11-3), `exigir_ativos_da_empresa(p_empresa, ids)` recusa ativo de outra.
- **As cinco RPCs de conta** (`0189`), as **oito da Zona destrutiva, a prévia e o import** (`0190`) e a **mesa** (`0191`)
  com `p_empresa uuid` 1º, sem default: a linha, a filial e o alvo têm de ser da empresa (42501, frase pt-BR); o "tudo" do
  reset é toda filial DESTA empresa, em todo comando, com a confirmação `RESETAR TUDO — <N> ATIVOS` / `<N> LANÇAMENTOS`
  (`rotulo_alcance_reset` conta); a trilha grava a empresa ALVO; as chaves de advisory carregam a empresa.
- **A mesa sem conflito entre empresas** (`0191`): as views agrupam por (empresa da filial, chave) — o par cruzado não é
  grupo, o gêmeo alheio não autoriza a exclusão do próprio, e a mesa da A não exibe nem apaga o ativo da B.
- **A trava do termo** (`0192`, decisão 7 do plano): `empresas_com_modelo_de_termo()` (a WAP) e o gatilho BEFORE INSERT em
  `termos_gerados`, 42501 *"A emissão de termo ainda não está disponível para esta empresa."*, em qualquer caminho.
- **O TS** passa a empresa a toda RPC por empresa: a da FILIAL quando a operação tem filial, senão a legada EXPLÍCITA
  (`empresaDaOperacao()` — o ponto de injeção da F70), contada pela catraca `src/lib/auth/empresa-legada-catraca.test.ts`.
  As recusas de cadastro manual e o import procuram o par só nas unidades da empresa do cadastro (a nota F66).
- **A contração** (`0193`): as 20 assinaturas antigas e `e_dev()` saem, só depois do deploy e da janela com Δ = 0 em
  `pg_stat_statements` (RUNBOOK, Anexo F67).

**Ponteiros das notas que estavam aqui.** Nota F63 (tirar o default das oito; o orçamento de 18 funções, 9 pontos TS,
scripts, `restaurar.mjs`, 27 roteiros; os três casos sem pai) → **F67C**. Nota F64 (o default das onze e de `filiais`;
`eventos_admin` na origem) → **F67C** (as oito destrutivas que gravam a trilha JÁ gravam a empresa: feito aqui). Nota F65
(a)–(d) (os leitores por chave natural, o `update motivos`, o vocabulário do import, o `max(versao)+1`) → **F67C**; (e)
`idsDeAdminsAtivos` e (f) as travas advisory → **feitas aqui**. Nota F66 (a ponte, `paresEmOutrasFiliais`,
`cadastrosComMesmaIdentidade`, a direção B, o `where` das views) → **feita aqui**; as policies de Storage e
`pode_ler_arquivo_termo` → **F67B**. Nota F66B (decisões 2 e 3; toda coluna `text` nova nasce com teto) → as fichas F67B e
F67C a herdam; a 3 está cumprida aqui e na nota da F69.

**Não entrou** (com destino). Os dois buckets, `persistirTermo`, o Realtime → F67B. O default `empresa_legada()` de
qualquer coluna e os escritores comuns → F67C. `profiles`, `handle_new_user` e a saída das contas dev de `membros` → F69.
A porta pública → F68. A empresa da sessão → F70. O `CLAUDE.md` da raiz → F71. O piso → F72.

**Entregas.** Migrations `0185`–`0193`; `src/lib/escopo/empresa-da-filial.ts`; `src/lib/actions/{admin,dev,dev-destrutivo,
conflitos,importar,ativos,compras,devolucao-fornecedor}.ts`; `src/lib/auth/{acesso,empresa-legada}.ts`;
`supabase/tests/{cargo_por_empresa,termo_bloqueado,conflito_entre_empresas,f67_rollback}.sql` (novos) e os estendidos
(`definer_sem_tenant`, `catalogo_*`, `isolamento_tenant` 10k–10m, `cargo_equivalencia`, `cargo_dev`, `dev_destrutivo`,
`conflito_filiais`, `import_*`); `supabase/rollback/F67-desfaz.sql`; `scripts/perf/conta-a-conta.mjs` (fases `f67-*`).

**Pronto quando.** `isolamento_tenant.sql` prova nas duas direções que o admin da A não escreve em nada da B — nas tabelas,
nas cinco RPCs de conta (10k), nas destrutivas (10l) — e que a trava do último administrador é por empresa (10m);
`conflito_entre_empresas.sql` verde; emitir termo para a B é recusado (`termo_bloqueado.sql`); o conta a conta dá 0
divergência nos dois bancos, antes e depois de cada lote; o injetor 170/170.

**Trava.** `cargo_por_empresa.sql` (P: as formas; Q: o piso só pareado; D: as destrutivas por empresa), a asserção 4 de
`definer_sem_tenant.sql`, `termo_bloqueado.sql`, `conflito_entre_empresas.sql`, a catraca TS da legada e as sete mutações
da F67 no injetor.

**Dependências.** F66, F66B.

**Risco.** Alto — mexe em tudo que destrói e no cargo de todo mundo. Mitigação: expandir e contrair (a antiga fica até a
prova de zero chamadas), o conta a conta contra um oráculo da regra de antes, ensaio antes, o rollback dos dois estados
ensaiado no CI.

**Reversão.** `supabase/rollback/F67-desfaz.sql` — idempotente nos dois estados (só a expansão; expansão + contração),
antes dos rollbacks da F66 para trás (RUNBOOK, Anexo F67).

---

### F67B — Storage e Realtime por empresa

*(Ficha REESCRITA pela F67B, 16/11/2026 — executada pela ordem [`prompts/F67B-storage-e-realtime-por-empresa-ultracode.md`](prompts/F67B-storage-e-realtime-por-empresa-ultracode.md),
plano [`PLAN-F67B.md`](PLAN-F67B.md), migrations `0194`–`0199`, versão `1.74.0`, relatório [`RELATORIO-F67B.md`](RELATORIO-F67B.md).
A ficha original foi escrita pela F67 (decisão 12/11-2 do Johnny). **No ar desde 16/11/2026**: o ensaio, que recusou as
cinco primeiras conexões da run (`28P01`), voltou na sexta; a expansão foi a produção antes do merge `d11daea`, a
contração depois da janela por objetos — o conta a conta em cada etapa.)*

**Objetivo.** Fechar os dois buckets e o canal de tempo real por empresa — as superfícies que nenhuma auditoria de RLS de
tabela examina.

**O que entrou (medido — PLAN-F67B §1 a §5).**

- **Bucket `termos` pela LINHA** (`0197`, `0198`): `pode_ler_arquivo_termo` pelo join com `termos_gerados` (membro ativo da
  empresa da linha; saiu das exceções de `definer_sem_tenant.sql`); `pode_escrever_arquivo_termo` delega a
  `pode_escrever_termo(empresa_id, ativo_ids)` — o degenerado é do admin da empresa DELA — com `coalesce(…, false)`. Nenhum
  objeto se move.
- **`persistirTermo` invertido** (`src/lib/termos/persistir.ts`): a linha antes do upload, com o rollback de cada ramo; as
  variantes antigas saem com o arquivo primeiro.
- **Bucket `backups-import` pela EMPRESA DO CAMINHO** (`0194`, `0195`, `0199`): `<família>/empresa-<uuid>/…` nas quatro
  famílias (import, reset — `global` virou `tudo` —, conflito, cópias do apagar ativo), montado só por
  `src/lib/storage/caminho.ts` e espelhado em SQL; as quatro policies exigem `empresa_do_caminho_backup(name)` (formas
  ancoradas, não `storage.foldername`, que o CI não tem) numa empresa que quem pede administra; as RPCs conferem a forma
  nova. Os ANTIGOS: legíveis só pelo admin da WAP, por cláusula FECHADA (16/11-1), nunca graváveis — não ficaram
  invisíveis, como a ficha original previa.
- **O import** usa o client administrativo só para os `.docx` depois da RPC (16/11-2).
- **A ferramenta nomeada de órfão** (`0196` + o card da Zona destrutiva): só a plataforma, só arquivos sem linha há mais de
  1 hora, trilha antes da cópia; a 12ª checagem nas duas formas e na raiz `orfao/`. Entregue, NÃO executada.
- **Realtime:** `filter: 'empresa_id=eq.<id>'` nas três assinaturas, a empresa por prop do servidor. A "RLS na publication"
  da ficha original é a RLS de SELECT da TABELA (a doc oficial): a trava de catálogo (`catalogo_policies.sql` 9c–9e) exige
  de toda tabela da publication `empresa_id`, policy de SELECT com o recorte e replica identity não-`full`.
  (`realtime_escopo.sql` não nasceu: o §9 do catálogo cobre o mesmo, e o comportamento por assinante não é provável sem
  segunda empresa num banco vivo.)

**Pronto quando — o estado.** Na mesa e no CI: o admin da A não lê nem grava objeto da B em nenhum dos dois buckets, nos
dois sentidos; o admin da A ainda apaga o degenerado da A; `pode_ler_arquivo_termo` saiu das exceções; o filtro sempre.
**No ar desde 16/11/2026** (a expansão antes do merge `d11daea`, a contração depois da janela por objetos — o conta a
conta 0 antes da contração e só as três divergências declaradas depois; `RELATORIO-F67B.md` §6). *(Corrigido pela F67C,
16/11/2026: esta linha ainda dizia "Falta o apply (ensaio → produção)" — fato 32 da ordem F67C.)*

**Trava.** `storage_por_empresa.sql` (T, D, B, E, F, O, L); `caminho.test.ts`; `persistir.test.ts`;
`assinatura-realtime.test.ts`; o §9 de `catalogo_policies.sql`; doze mutações; `f67b_rollback.sql` +
`rollback-f67b.test.ts`.

**Reversão.** `supabase/rollback/F67B-desfaz.sql` (os dois estados), ANTES do da F67 — RUNBOOK, Anexo F67B.

---

### F67C — O fim do default (a escrita informa a empresa)

*(Ficha REESCRITA pela F67C, 16/11/2026 — executada pela ordem [`prompts/F67C-fim-do-default-ultracode.md`](prompts/F67C-fim-do-default-ultracode.md),
plano [`PLAN-F67C.md`](PLAN-F67C.md), migrations `0200`–`0204` (a expansão) e `0205`–`0207` (a contração), versão
`1.75.0`, relatório [`RELATORIO-F67C.md`](RELATORIO-F67C.md). A ficha original foi escrita pela F67 (13/11/2026, decisão
12/11-2 do Johnny) e está preservada abaixo como "ficha de origem"; as decisões 16/11-3 — uma run, em lotes por família —
e 16/11-4 — o seed só diz a empresa de hoje — a mudaram.)*

**Objetivo.** Tirar o `default public.empresa_legada()` das colunas `empresa_id` — toda escrita passa a dizer a empresa, e
nenhuma linha nasce "da WAP por omissão".

**O que entrou (medido — PLAN-F67C §1 a §7).**

- **As 18 funções SQL** que inseriam numa das 20 sem a coluna (29 INSERTs — a ficha de origem contava 16, sem a
  `import_gravar_trilha` da F64 e a `registrar_limpeza_termos_sem_linha` que a F67B criou): 17 recriadas com a MESMA
  assinatura gravando a empresa da FILIAL da própria linha pela ponte única `empresa_da_filial` (`0200`–`0204`; nenhuma
  passou a LER `empresa_id`), e a ferramenta de órfão com uma assinatura nova `(p_empresa uuid, …)` — a da operação — ao
  lado da antiga, que caiu na contração.
- **Os 17 escritores do app** (a ficha de origem dizia 9 pontos e citava `termos.ts:532`, que a F67B levou para
  `src/lib/termos/persistir.ts`), cada um pela fonte da tabela-verdade (§2.2 do plano); **a trilha** (`registrarEventoAdmin`,
  15 chamadas) com a empresa ALVO obrigatória; **o tipo como trava** (`empresa_id` obrigatório no `Insert` das 20; uma
  trava de mesa reprova o `?` de volta — o gate de deriva não vê opcionalidade).
- **Os 16 INSERTs dos scripts + 3 SQL do instrumento `medir-itens.mjs`** (a ficha de origem não os contava) e o
  `restaurar.mjs` (a linha de backup sem a chave restaura com a empresa da filial dela no destino).
- **Os 703 INSERTs dos roteiros em 35 arquivos** (a ficha de origem dizia 569 + 38 + 22; os roteiros cresceram) — o valor
  explícito é o que o default dava (`public.empresa_legada()`), e nenhuma asserção de fixture mudou (986 = 986); as travas
  invertidas de propósito (15b/15c/15e, 1a de `empresa_no_acervo` e de `empresa_no_vocabulario`, 5b, 8a de `restauracao`)
  estão declaradas.
- **Os leitores por chave natural** (nota F65 (a)–(d)): `resolverFilialPorSlug`, os homônimos de tipo/item/colaborador, as
  leituras por `nome_chave` do campo, o vocabulário do import (só no TS — a RPC não o lê, medido), a última versão do
  relatório; e o `update motivos` com a empresa. Fora: a view `v_colaboradores_textos` (sem empresa — F70).
- **A régua "ninguém lê" mudou de natureza** (escrever não é ler; ler continua nominal), sem afrouxar a leitura (sabotagem G).
- **As travas novas**: a 15l (nenhuma `empresa_id` de `public` com default, derivada do catálogo), a 15m (todo INSERT
  numa das 20 tem a coluna), a varredura de escrita no disco/TS/scripts, a trava do tipo, a da trilha; o roteiro
  `escrita_por_empresa.sql` (a escrita da B nasce da B, nas 17 funções e no import; `23502` sem a coluna; a empresa
  errada recusada; o motivo nas duas); quatro mutações novas (184 → 188) e duas que mudaram de sentido.
- **A janela por FORMA** em `pg_stat_statements` (só número; o PostgREST põe na lista só as chaves do payload), a **Skew
  Protection medida ligada** e a **vigília** dos `23502` depois de cada drop — o que a ficha de origem não tinha.

**Pronto quando — o estado.** **No ar desde 17/11/2026** (a expansão antes do merge `16031e9c`, a contração `0205`–`0207`
às 07:06–07:17 depois da janela de 12 h da Skew Protection, com a vigília limpa — 0 `23502`): nenhuma das 22 colunas
`empresa_id` de `public` tem default nos dois bancos. Detalhe no topo de [`RELATORIO-F67C.md`](RELATORIO-F67C.md).

**Trava.** 15b/15c/15e (invertidas), 15l e 15m de `catalogo_policies.sql`; `escrita-com-empresa.test.ts`;
`empresa-obrigatoria-no-insert.test.ts`; `escrita_por_empresa.sql`; `f67c_rollback.sql` + `rollback-f67c.test.ts`.

**Reversão.** `supabase/rollback/F67C-desfaz.sql` (os dois estados; o `set default` primeiro, por lote), ANTES do da F67B
— RUNBOOK, Anexo F67C.

**Notas para as fases seguintes.**

- *(Nota F67C → F68.)* `senhas_acesso` grava a empresa da OPERAÇÃO (`empresaDaOperacao()`) até a porta pública dizer a
  da senha; `resolverFilialPorSlug` no visualizador por senha usa a da operação até lá.
- *(Nota F67C → F70.)* Cada `empresaDaOperacao()` que a F67C acrescentou (os escritores sem pai, os leitores sem filial,
  o colaborador de lote multi-filial, o consolidado) vira a empresa da SESSÃO — todos contados pela catraca
  `empresa-legada-catraca.test.ts`, com destino. **O vocabulário inicial de uma empresa nova** (termos de categoria e de
  estado, prefixos de patrimônio): sem ele, o import dela não encontra termo nem prefixo. A view `v_colaboradores_textos`
  por empresa.
- *(Nota F67C → F71.)* O `CLAUDE.md` da RAIZ ainda não fala do fim do default (a regra de acesso, o mapa) — esta fase não
  o edita; a F71 o alcança.

---

*Ficha de origem (F67, 13/11/2026), preservada:*

**Entra.**

- *(Nota F63, 23/09/2026 — movida da ficha F67.)* **Tirar o default das OITO** do acervo (`alter column empresa_id drop
  default`, uma migration por lote, com a trava 15b de `catalogo_policies.sql` invertida no MESMO commit — hoje ela EXIGE o
  default). **O orçamento medido na F63** (`PLAN-F63.md` §2), tudo o que passa a informar a empresa: **18 funções SQL** que
  inserem nas oito (`criar_compra_lote`, `devolver_ao_fornecedor`, `import_criar_ativos`, `criar_movimentacao_com_itens`,
  `estornar_movimentacao_com_itens`, `import_lancar_movimentacoes`, `lancar_itens_lote`,
  `reabrir_pendencias_item_com_estornos`, `resolver_pendencias_item_com_lancamentos`, `transferir_item`,
  `movimentacao_abrir_pendencias_item`, `confirmar_assinatura_lote_com_anotacoes`, `confirmar_assinatura_termo_com_anotacao`,
  `corrigir_patrimonio_com_anotacao`, `definir_service_tag_com_anotacao`, `desfazer_confirmacao_termo_com_anotacao` — e
  `forcar_estado_ativo`/`forcar_saldo_item`, que a F67 já fez gravar a empresa explícita: saem do orçamento); **9 pontos
  TS** (`itens.ts:448/572/711`, `ativos.ts:128`, `pendencias.ts:442`, `termos.ts:532`, `colaboradores.ts:167/198/301`); os
  scripts (`seed.ts`, `import/carga.ts`, `smoke/fixtures-passe2.ts`) e `db/restaurar.mjs` (um backup de antes da F63 não
  tem a chave); **27 roteiros** com 569 INSERTs nas oito; e os **quatro pontos do `INVENTARIO-LEITURAS.md`**
  (`criarColaboradorInline`, `criarColaborador`, `consolidarColaboradores`, `estornarLancamento`). **Três casos não têm pai
  de onde tirar a empresa** (`itens`, `termos_gerados`, colaborador sem filial): a fonte é a empresa de quem escreve.
- *(Nota F64, 23/09/2026 — movida da ficha F67.)* **Tirar o default das ONZE** do lote 2 e o de `filiais`, com a trava
  **15e** invertida no MESMO commit. **`eventos_admin.empresa_id` preenchido NA ORIGEM**: o único escritor TS,
  `src/lib/auditoria-registro.ts:30` (15 chamadas de `registrarEventoAdmin`), — as 8 funções SQL que gravam a trilha (as
  destrutivas e a mesa) JÁ gravam a empresa explícita desde a F67, e saem do orçamento. **O fim do default de `filiais`**
  (a empresa de quem cria a filial, `admin.ts:610`). O orçamento medido na F64 (`PLAN-F64.md` §2): `import_gravar_trilha`;
  os INSERTs TS `tipos-item.ts:104`, `admin.ts:733`, `kits.ts:64`, `senhas.ts:161`, `relatorios.ts:143`,
  `unidades-apelidos.ts:62`; os scripts `seed.ts:1525`, `smoke/persona.ts:80`, `manutencao/gerar-errata-truncamento.ts`; e
  os roteiros que inserem nas onze (38 INSERTs em ~15 roteiros, mais 22 em `filiais` em 10).
- *(Nota F65 (a)–(d), 23/09/2026 — movida da ficha F67.)* Com os uniques por empresa, uma chave natural deixa de ser
  única no SISTEMA: (a) **os leitores por chave natural sozinha** — `resolverFilialPorSlug`
  (`queries/relatorios/comum.ts:43`), `actions/tipos-item.ts:67` (`slug`), `actions/itens.ts:656` e
  `actions/colaboradores.ts:116` / `queries/colaboradores.ts:388` (`nome_chave`) — ganham a empresa de quem escreve; (b)
  **`actions/admin.ts`, `update motivos … .eq('codigo')`** — com duas empresas, grava nas DUAS: o mais grave; (c)
  **`lerVocabularioImport` e a RPC do import** leem termo/prefixo sozinhos; (d) **o `max(versao)+1` sem empresa**
  (`actions/relatorios.ts:139`, `lerUltimaVersao`).
- **O que a F67 deixou explícito para cá:** a catraca TS da legada (`src/lib/auth/empresa-legada-catraca.test.ts`) — as
  entradas que dependem da "empresa de quem escreve" — e as linhas da tabela-verdade do PLAN-F67 §2 com destino F67C.

- *(Nota F67B, 16/11/2026 — o Storage já diz a empresa; a linha do termo ainda não.)* Os caminhos de `backups-import`
  nascem com a empresa EXPLÍCITA desde a F67B (`src/lib/storage/caminho.ts`: a da filial no import e no reset por
  filial, a da operação no "tudo", na mesa e no apagar ativo) — nada ali depende do default. A LINHA de `termos_gerados`
  ainda nasce com o default (`persistirTermo`, `src/lib/termos/persistir.ts`, não passa `empresa_id`), e é ela que
  decide o bucket `termos` desde a `0198`: quando o default sair, `persistirTermo` passa a empresa de quem gera (a dos
  ativos do termo), e `storage_por_empresa.sql` (bloco T) já prova o bucket por empresa com linhas plantadas nas duas.

**Não entra.** A empresa ESCOLHIDA na tela (F70): a F67C usa a empresa de quem escreve resolvida no servidor; o seletor é
da F70.

**Entregas.** Migrations de `drop default` por lote; os escritores SQL e TS acima; `restaurar.mjs`; os roteiros.

**Pronto quando.** Nenhuma coluna `empresa_id` das 20 tem default; as travas 15b/15e invertidas (EXIGEM a ausência); todo
INSERT do app, dos scripts e das funções informa a empresa; um backup de antes da F63 restaura com a empresa preenchida.

**Trava.** 15b e 15e de `catalogo_policies.sql`, invertidas; uma varredura de INSERT nas 20 sem `empresa_id` (SQL e TS).

**Dependências.** F67 (a escrita já recebe a empresa nas RPCs), F67B.

**Risco.** Alto em volume (centenas de INSERTs). Mitigação: um lote por família, o default sai por último em cada lote,
ensaio antes.

**Reversão.** `alter column … set default public.empresa_legada()`, por lote.

---

### F68 — A porta pública por empresa

*(Ficha REESCRITA pela F68, 19/11/2026 — executada pela ordem [`prompts/F68-porta-publica-por-empresa-ultracode.md`](prompts/F68-porta-publica-por-empresa-ultracode.md),
plano [`PLAN-F68.md`](PLAN-F68.md), migrations `0208`–`0212` (só expansão), versão `1.76.0`, relatório
[`RELATORIO-F68.md`](RELATORIO-F68.md). A ficha original foi escrita pela F67 (13/11/2026) e está preservada abaixo como
"ficha de origem"; a decisão 19/11-1 do Johnny a DIVIDIU em F68 (a porta e os relatórios gerados) e F68B (o relatório ao
vivo pela porta, mais a contração), e as decisões 19/11-2 e 19/11-3 fixaram o resto do desenho.)*

**Objetivo.** Tirar o service role da única superfície sem login e fazer a senha de visualização pertencer a uma empresa —
no banco e no tipo —, entregando a porta por empresa com os relatórios gerados; o ao vivo é a F68B.

**O que entrou (medido — PLAN-F68 §0 a §7).**

- **As duas funções de `anon`** — `relatorio_publico_abrir` e `relatorio_publico_dados` — e a projeção
  `relatorio_publico_projetar` (sem EXECUTE a ninguém): as ÚNICAS exceções de `anon` da base, nominais, `security definer`,
  `search_path=''`, sem EXECUTE a `public`/`authenticated`/`service_role`. `dados` tem lista FECHADA de pedidos (`porta`,
  `sessao`, `gerados`, `gerado`, `encerrar`).
- **A senha conferida pelo banco**: bcrypt do `pgcrypto`, custo 10 (medido 91 ms em produção e 60 ms no ensaio), K = 5
  senhas ativas bcrypt por empresa, sempre 5 `crypt()` (as cinco recusas — sem senha, errada, revogada, slug inexistente,
  senha de A no slug de B — têm UMA cara e o mesmo trabalho); senha acima de 72 bytes é recusada, não pré-hasheada.
- **A sessão no banco** (`sessoes_visualizador`, deny-all): token de 32 bytes gerado no banco, guardado só como sha-256,
  24 h, conferida por dentro a cada pedido, e morre com a revogação da senha. O cookie `wap_porta` carrega o token cru,
  `path: /r/<slug>`.
- **O contador** (`porta_tentativas`, deny-all): teto por EMPRESA (20 por 60 s) e depois por empresa + origem (5 por 60 s);
  slug inexistente num balde só; origem guardada só como md5; erro do contador recusa antes de qualquer senha.
- **A rota** `/r/<slug>/relatorios/{acesso,gerados,gerados/<id>,<filial>}` fora de `(app)` (o ao vivo mostra um aviso até a
  F68B) e o **308** de `/relatorios/**` sem operador para a porta da legada; com operador, nada muda.
- **A lista branca com fonte única** (`src/lib/relatorios/lista-branca-porta.ts`) e a trava TS↔SQL: 213 de 228 campos do
  snapshot saem, sem nome de pessoa nem id interno; o texto livre sai (decisão 7) e vai em "o que o relatório não prova".
- **A gestão das senhas por empresa**: `senha_acesso_criar`/`_conferir`/`_definir_status` (`authenticated`, `e_admin_na`),
  `senhas.ts` com o client de SESSÃO e sem `createAdminClient`; `unique (empresa_id, id)` em `senhas_acesso`; a trilha grava
  a empresa da linha.
- **O ramo do visualizador saiu de `(app)`** (`resolverAcessoRelatorio` perde o modo `viewer`); as 5 senhas scrypt de hoje
  deixam de abrir por construção — não foram tocadas (md5 das linhas igual antes e depois).
- **`publico.ts`**: client `anon` sem cookie, só `abrirPorta`/`pedirPorta`, por `chamarRpc` e Zod.

**As divergências medidas contra a ficha de origem** (fato 24): (1) a numeração é `0208` e a versão `1.76.0`, não
`0166`–`0168`; (2) `abrir` recebe a SENHA e `dados` a SESSÃO — não o `senha_id` "já verificado pelo servidor"; (3) a rota
antiga atrás de flag foi descartada (decisão 13: manteria o service role vivo); (4) `p_com_pessoas => false` não existe — a
minimização é a lista branca; (5) `isolamento_viewer.sql` nasce aqui.

**O que esta fase ACRESCENTOU à ficha**: a divisão F68/F68B; a sessão no banco (o `senha_id` como portador foi
descartado — ADR §20); o teto por EMPRESA, porque a chave `anon` é pública e quem chama `abrir` direto forja a origem; a
gestão por empresa no banco; a lista branca com trava; o `pgcrypto` e o teto de 3 s no bootstrap do CI; a contração
(`registrar_tentativa_senha`/`senha_tentativas`) adiada para a F68B.

**Pronto quando — o estado.** **No ar desde 19/11/2026**: as `0208`–`0212` aplicadas no ensaio (11:49–11:53) e em produção
(11:59–12:02), com o `md5` de cada `prosrc` e comentário = o arquivo e a paridade do catálogo (`0d347254…` nos dois); a
prova viva no ensaio 10/10 e as cinco recusas a ±0,3%; o app pelo merge `8c40fb47` (deploy às 12:21), o smoke com o mapa
novo 114 OK · 0 falha. Falta só o passo do Johnny: criar as senhas novas e revogar as 5 antigas (as antigas não abrem a
porta). Detalhe no topo de [`RELATORIO-F68.md`](RELATORIO-F68.md).

**Trava.** `supabase/tests/isolamento_viewer.sql` (21 asserções; o cabeçalho diz por que só passou a ser testável agora,
com o service role fora da porta); o par 4a/4b de `catalogo_secdef.sql` (`k_secdef_anon`); a asserção 5 de
`seguranca_catalogo.sql`; `fronteira-viewer.test.ts` reescrito; `lista-branca-porta.test.ts`; `porta.test.ts`;
`porta-rotas.test.ts`; o confinamento da porta; `rollback-f68.test.ts` + `f68_rollback.sql`; nove mutações no injetor
(teto 188 → 197).

**Reversão.** Revert do PR de código + deploy PRIMEIRO; depois `supabase/rollback/F68-desfaz.sql` (`0212` → `0208`). RUNBOOK,
Anexo F68 — inclusive a trava de emergência: revogar o EXECUTE de `anon` nas duas portas.

**Notas para as fases seguintes.**

- *(Nota F68 → F68B.)* A contração (`registrar_tentativa_senha` e `senha_tentativas` saem; `VIEW_SESSION_SECRET` sai do
  ambiente; a janela por `pg_stat_statements` a partir do T0 = 16 chamadas do `service_role`), o `ViewerAutoRefresh` e o
  ramo morto das páginas do operador.
- *(Nota F68 → F69.)* A lista das senhas por empresa em `queries/admin.ts` (`listarSenhasAcesso`) continua sem recorte; a
  plataforma na gestão das senhas de outra empresa.
- *(Nota F68 → F70.)* A empresa ESCOLHIDA ao criar a senha (hoje `empresaDaOperacao()`, catraca `senhas.ts` operação 3); o
  slug da sessão.
- *(Nota F68 → F71.)* O `CLAUDE.md` da raiz ficou velho em: "Visualizador = senha (`admin/senhas`, hash `scrypt` **nativo**
  — proibido lib de hash) → cookie httpOnly, só `/relatorios/**` … As queries dele rodam no servidor com o client
  administrativo (`resolverAcessoRelatorio`)" e a menção ao scrypt. SÓ listadas: o arquivo NÃO foi editado aqui.
- *(Nota F68 → F73.)* O smoke positivo da porta com uma senha só do smoke (não há senha bcrypt em produção até alguém criar
  uma); o WAF para força bruta distribuída.

---

*Ficha de origem (F67, 13/11/2026), preservada:*

**Objetivo.** Tirar o service role da única superfície sem login, e fazer a senha de visualização pertencer a uma empresa — no banco e no tipo.

**Por que é a fase que destrava o piloto.** `resolverAcessoRelatorio()` (`acesso.ts:443-457`) devolve, para o modo viewer, um `createAdminClient()` — service role, `rolbypassrls`. As quatro defesas que a virada monta (RLS por membership, FK composta, roteiro de isolamento, guarda nas RPCs) **são todas irrelevantes nesse caminho**. O tripwire do repositório já diz, textualmente, que *"para o viewer, o RLS NÃO é a segunda linha; o único muro é o CÓDIGO das queries de relatório"*. Numa empresa isso é decisão defensável; com duas, uma senha válida abre o relatório de qualquer empresa trocando o slug na URL.

**Entra.**

- **O tenant do visualizador deriva sempre do `senha_id` do cookie**, nunca do slug. O slug serve para exibição e é **conferido contra** a empresa derivada — divergiu, **404, não redirect**. Rota passa a `/r/<slug-da-empresa>/relatorios/...` com 308 dos endereços antigos.
- **`entrarComSenha` deixa de varrer.** Hoje faz scrypt linear sobre todas as senhas ativas do sistema. Passa a exigir a empresa na rota e consultar `.eq('ativa', true).eq('empresa_id', <empresa da rota>)`. **As cinco recusas têm a mesma cara** — sem senha, senha errada, senha revogada, slug inexistente, e senha de A no slug de B devolvem exatamente a mesma resposta, e a função faz o mesmo trabalho nos dois caminhos (calcula um hash mesmo sem candidato) para não vazar por tempo. Força bruta: janela de 60 s, teto por (empresa, origem), com o `error` do rate-limit **não** mais descartado (F64).
- **O service role sai da porta.** Duas RPCs `security definer` — `relatorio_publico_abrir(slug, senha, origem)` e `relatorio_publico_dados(...)` — recebem o `senha_id` já verificado pelo servidor e derivam a empresa **por dentro**; `revoke all … from public, authenticated, service_role` e `grant execute … to anon`. São a **única exceção de `anon` de toda a base**, e por isso são pequenas, auditáveis por inteiro e nomeadas na varredura de catálogo. Cliente próprio em `src/lib/supabase/publico.ts` que **não lê cookie de sessão nenhum** — se a página pública falasse pelo cliente de sessão, bastaria um operador estar logado para o papel virar `authenticated` e a chamada ser recusada, um bug que só aparece para quem tem conta.
- **Minimização:** o painel público é montado sem dado pessoal (`p_com_pessoas => false`), e os blocos com nome de pessoa **não são computados** — não são montados e descartados.
- **A diagonal**, que é o ataque novo desta fase: `relatorio_publico_dados` exige que o slug pedido **bata com a empresa da sessão**.
- `fronteira-viewer.test.ts` reescrito para a superfície nova (que passa a ser duas RPCs, não N módulos de query).

*(Nota F64, 23/09/2026: **o `error` do rate-limit já não é descartado.** Desde a F64 (decisão 3 do Johnny, que reverte
a X4) `entrarComSenha` lê `{ data, error }` de `registrar_tentativa_senha` e, com `error`, RECUSA antes de ler ou
conferir qualquer senha, com mensagem genérica, e registra a falha sem o IP. **Fica para cá, como a ficha já dizia:** a
varredura linear com scrypt, a rota por empresa, as cinco recusas com a mesma cara e o teto por `(empresa, origem)`.
`senhas_acesso.empresa_id` existe desde a `0163` (default a WAP até a F67) e ninguém a lê — o primeiro leitor é esta
fase.)*

**Não entra.** Subdomínio por empresa (o slug na rota basta, e a resolução fica numa função só — trocar "slug na rota" por "slug no host" depois é mudança localizada).

**Entregas.** Migrations `0166`–`0168`, `src/lib/supabase/publico.ts`, `src/lib/auth/acesso.ts`, `src/app/r/**` + 308, `src/lib/actions/senhas.ts`, `fronteira-viewer.test.ts`, `supabase/tests/isolamento_viewer.sql`.

**Pronto quando.** `resolverAcessoRelatorio` não menciona `createAdminClient` no ramo do viewer; `isolamento_viewer.sql` verde (duas senhas iguais em empresas diferentes coexistem e cada uma abre só a sua; senha de A no slug de B recusa; `/r/<slug-de-B>/…` com sessão de A recusa); os 308 funcionam com um link antigo real; smoke da porta pública verde.

**Trava.** `isolamento_viewer.sql` — que **só passou a ser testável em SQL depois** de esta fase tirar o service role da porta; escrever isso no cabeçalho, porque antes disso o passo seria um `✓` vazio dando falsa segurança. Mais o par de asserções do catálogo: nenhuma função de `public` executável por `anon` fora da lista nominal de duas, **e** essas duas continuam lá (sem o segundo, bastaria alguém revogar a porta pública para o cenário passar por engano).

**Dependências.** F50 (superfície do viewer derivada), F64 (`senhas_acesso.empresa_id`), F67.

**Risco.** É a superfície mais exposta do produto. Mitigação: as duas funções são pequenas e auditáveis por inteiro; mutações no injetor mirando cada uma das cinco recusas; a rota antiga permanece atrás de flag até a nova estar provada, e o corte é entrega avulsa PATCH.

**Reversão.** Reativar a rota antiga (mantida por uma fase) + `alter policy`.

---

### F68B — O relatório ao vivo pela porta pública

*(Ficha REESCRITA pela F68B, 30/11/2026 — executada pela ordem [`prompts/F68B-relatorio-ao-vivo-pela-porta-ultracode.md`](prompts/F68B-relatorio-ao-vivo-pela-porta-ultracode.md),
plano [`PLAN-F68B.md`](PLAN-F68B.md), migrations `0213`–`0216` (a expansão) e `0217` (a contração), versão `1.77.0`,
relatório `RELATORIO-F68B.md` (escrito no fechamento da fase). A ficha de origem foi escrita pela F68 (19/11/2026) e está
preservada abaixo como "ficha de origem"; as decisões 30/11-1 e 30/11-2 do Johnny fixaram o método e a prova em produção.)*

**Objetivo.** Devolver o relatório ao vivo (`/r/<slug>/relatorios/<filial>`) ao gestor que entra por senha, SEM service
role e sem nome de pessoa — pela MESMA montagem do operador, lendo pela porta —, e contrair o que a F68 deixou de pé.

**O que entrou (PLAN-F68B §1 a §7).**

- **A fonte de leitura.** `FonteRelatorio` (`src/lib/relatorios/montagem/fonte.ts`, só tipos): um método por leitura do
  censo, devolvendo as LINHAS já no formato que a montagem consome. `getSnapshotRelatorioV2` passou a receber a fonte; a
  empresa saiu da assinatura. Duas fontes: a do operador (`src/lib/queries/relatorios/fonte-operador.ts`, o código de antes,
  movido sem mudar nenhuma consulta) e a da porta (`src/lib/relatorios/fonte-porta.ts`, ao lado de `porta-sessao.ts`).
  **A montagem mora em `src/lib/relatorios/montagem/`** (`snapshot`, `estoque`, `movimentacoes`, `itens`), FORA de
  `queries/`, e não cria client nem importa `@/lib/supabase/*` (só tipos) — um `CLAUDE.md` aninhado novo guarda a regra.
- **As 25 leituras pela porta**: 25 pedidos `ler_*` na lista FECHADA de `relatorio_publico_dados` (a `0216`, os 5 pedidos da
  F68 byte a byte), `p_args` validado por dentro antes de qualquer leitura. As leituras moram em três auxiliares por família
  de tabela — `relatorio_publico_ler_ativos` (`0213`), `_ler_movimentacoes` (`0214`), `_ler_itens` (`0215`) —,
  **`security invoker`, `search_path` vazio, sem EXECUTE para ninguém**: cada uma recebe a empresa já derivada da sessão,
  filtra TODA tabela por ela (a diagonal por linha, inclusive dos ids recebidos), recorta as `rel_*_filiais` pela lista de
  filiais DA EMPRESA e **não seleciona coluna de pessoa**.
- **A projeção antes do render.** A lista branca ganhou a seção `leituras` (uma lista por pedido, TS↔SQL); a página
  `[filial]` projeta o snapshot montado por `LISTA_DO_SNAPSHOT` (a mesma dos gerados) antes de passar qualquer prop: o
  payload RSC não leva id interno nem pessoa. A anotação sai sem autor; as pendências, `[]`; o texto livre fica (decisão 7
  da F68), declarado em "o que o relatório não prova".
- **A equivalência em TRÊS camadas.** (a) Por construção: a mesma montagem. (b) Leitura a leitura no CI
  (`supabase/tests/f68b_equivalencia.sql`, E1–E10d, 14 asserções): a porta como `anon` = a consulta do operador em SQL como
  `authenticated` sob RLS, menos as colunas de pessoa, na mesma ordem e na mesma página. (c) De ponta a ponta, no ensaio e em
  produção (`scripts/perf/regua-snapshot.mts --porta`): o md5 do snapshot da porta projetado = o do operador projetado, nas
  21 combinações da régua. Resultado em 30/11/2026: **28/28 no ensaio e 28/28 em produção** (as 21 combinações — o Consolidado
  e as 6 filiais × três períodos fechados — mais o período padrão do ao vivo, terminando hoje; o md5 da porta = o do operador
  em todas). A contagem de respostas e linhas pela forma Zod da porta não está fechada nesta ficha (ver `RELATORIO-F68B.md`).
- **A contração (`0217`, DESTRUTIVA).** `registrar_tentativa_senha` e `senha_tentativas` saem dos dois bancos, depois do
  deploy, da prova com a senha de prova e da janela por `pg_stat_statements` remedida em cada banco; `view-cookie.ts`, o
  cookie `wap_view` e `VIEW_SESSION_SECRET` saem do app e do ambiente. As 7 linhas de `senha_tentativas` NÃO foram para
  `backups_migration` (contadores vencidos, a chave é IP — decisão 12 do plano). Medido em 30/11/2026: a janela remedida logo antes, em cada banco — produção
  `service_role` 16 (igual ao T0 de 19/11; nenhuma chamada desde o deploy da v1.76.0), ensaio 0; `0217` aplicada no ensaio às
  16:50 e em produção às 16:51 (-03); `registrar_tentativa_senha` e `senha_tentativas` fora dos dois bancos; funções 126 → 125,
  definer 75 → 74, relações 40 → 39.
- **O `ViewerAutoRefresh` e a memória do "Ao vivo"** voltam, em `/r/**` (60 s, pausa em aba oculta); o item "Ao vivo" do
  menu do visualizador lê a memória e monta o endereço da PORTA. O ramo morto das páginas do operador em
  `(app)/relatorios/**` saiu (o diff é só remoção).

**O que NÃO mudou (fato medido).** A tela `admin/senhas`, `src/lib/actions/senhas.ts` e `src/components/admin` não tiveram
uma linha alterada nesta fase (`git diff main...HEAD` vazio nos três); `listarSenhasAcesso` segue como a F68 a deixou.

**As divergências medidas contra a ficha de origem e contra a ordem** (fato 20 do PLAN-F68B): (1) a montagem mora em
`src/lib/relatorios/montagem/`, não em `src/lib/queries/relatorios/` como a ordem sugeria — a proposta exigiria ~10
exceções nominais em `queries/**` na fronteira (11 ofensores medidos), e isso é afrouxar; (2) as três auxiliares são
`security INVOKER` e sem EXECUTE para ninguém, não `definer` como a proposta original — um EXECUTE dado por engano a `anon`
não abre nada, e a trava 4c acusa o grant pelo nome; (3) o censo da ficha tinha ~25 leituras e fechou em **26** (faltavam a
contagem da tabela do período, o recorte do Consolidado, os tipos de item da página e a resolução da filial); (4) as
`rel_*_filiais` são `security invoker` SEM guarda (`0143`, `0179`): chamadas de dentro de uma definer correm como o dono e
pulam a RLS — o recorte da porta TEM de vir da lista de filiais da empresa da sessão, montada por dentro; (5) o ensaio
acordou sozinho (`COMING_UP` às 13:14) e `conflito_entre_filiais` caiu de 59 para **57** sem a fase — a linha travada é 57;
(6) o advisor ganhou 1 WARN `auth_leaked_password_protection` (configuração do Auth, anterior à F68).

**O que esta fase ACHOU antes de qualquer apply.** O roteiro de equivalência pegou um vazamento: `rel_saldo_itens_filiais` e
`rel_mov_itens_filiais` (`0143`) são INVOKER e percorrem `public.itens` inteiro; na porta, sem RLS (a auxiliar roda com o
dono de `relatorio_publico_dados`), a sessão de A via os itens de B (nome, grupo) com saldo zero. Corrigido na própria
`0215` — nunca aplicada em banco nenhum; o lock foi regravado com `--regravar-alterada` — com os ramos `ler_saldo_itens` e
`ler_mov_itens` filtrando cada linha pelo item da empresa da sessão; a V18 ganhou o caso. Evidência:
`f68b-evidencias/D-equivalencia/` (a `0215` de antes: E6, E9 e a V18 vermelhas; a de depois: 14 de 14 verdes).

**Os números medidos.**

- **Os tempos como `anon`** (o pior caso de cada pedido pelo HTTP, n ≥ 10, Consolidado e maior filial, "Tudo" e a faixa
  inteira; teto da régua 2,5 s para o `statement_timeout` de 3 s): medido em 30/11/2026 — no ensaio, dentro da montagem (n = 10, Consolidado e a maior filial, com "Tudo" e com a faixa 1900→2999), o pior caso de cada um dos 25 pedidos ficou abaixo de 1,2 s (máx 1.173 ms); em produção, no banco (`pg_stat_statements`, as 2.633 chamadas da porta como `anon`), média 44,1 ms e máximo 402,5 ms — o teto de 3 s nunca foi tocado; cada pedido em série (n = 10) ficou abaixo de 364 ms no pior caso (o mais lento, `ler_tabela`); a PÁGINA do ao vivo no app no ar teve, no Consolidado, p50 902 ms e máximo 1.458 ms e, numa filial, p50 432 ms e máximo 440 ms. Numa rodada da máquina do agente, com a montagem concorrente, 5 pedidos passaram de 2,5 s no HTTP (máx 5,0 s, até `ler_filiais`, uma consulta trivial): é fila da concorrência da própria montagem, não execução da função. Veredito da decisão 6: a régua de 2,5 s, escrita antes de medir, foi cumprida pela execução nos dois bancos; a cauda do as-of (3.206 ms como `authenticated` em 19/11) não reapareceu como `anon` (ver `RELATORIO-F68B.md`).
- **As chamadas por render** (o custo do refresh de 60 s): o número de chamadas a `dados` por render do Consolidado e a confirmação de que o contador só pesa em `abrir` não
  estão entre os números fechados nesta ficha (ver `RELATORIO-F68B.md`).
- **"Nada muda para o operador"**: a régua do operador (21 combinações) tirada pelo código da `main` — md5 de tudo `16c6bedd…`
  em produção e `09429438…` no ensaio — e de novo pelo código da branch e depois do deploy. Medido em 30/11/2026: ensaio `09429438…` igual antes e no SHA congelado; produção `16c6bedd…` no "antes" (13:20) e `f513e685…` à tarde — o dado da semana 23–27/11 andou (duas combinações, +530 B), e a `main` no mesmo minuto dá o MESMO `f513e685…`; depois do deploy, `f513e685…` nas 21 combinações, igual a antes do deploy.
- **O CI e as contagens**: 28 asserções em `isolamento_viewer.sql` (as 21 da F68 + V13–V18); `f68b_equivalencia.sql` 14 na mesa e 15 no CI;
  teto do injetor 197 → **205** (oito mutações, todas DETECTADAS na mesa PGlite, evidência em `f68b-evidencias/E-mutacoes/`).
  No CI do SHA congelado (run 46491009674; `verificar` e `banco-sem-docker` verdes): vitest 286 arquivos / 9.202 casos; injetor 205/205 mutações
  detectadas pelo cenário nomeado; `isolamento_viewer.sql` 28/0, `f68b_equivalencia.sql` 15/0, `f68b_rollback.sql` 9/0; a constante L4 de
  `integridade_tenant` `18b536e3…` (46 funções). Paridade do catálogo ensaio × produção: o TSV de todas as funções `d09e12f6…` nos dois
  depois da expansão e `9500b2f5…` nos dois depois da contração (125 funções, 39 relações; a contagem de "113 funções de tipo" não foi
  remedida à parte); as 121 funções fora da fase byte a byte (`94ec6084…`) e as 62 policies iguais (`cee318f5…`), e `anon` executa só as
  duas portas, nos dois bancos. As 13 checagens nos números travados nos dois bancos (produção: `arquivo_termo_orfao` 3, `backup_orfao` 12,
  `conflito_entre_filiais` 57, `detentor_em_estado_sem_dono` 1; ensaio: `operador_sem_filial` 1).

**Pronto quando — o estado.** SHA de código congelado `4e3b4ce1` (congelado primeiro em `4b190965`; o CI desse SHA acusou uma mutação que ABORTAVA o
`isolamento_viewer.sql` em vez de reprovar — `f68-gestao-sem-guarda-da-empresa` — e o conserto moveu o congelamento); 15 commits de código na branch
`f68b-ao-vivo-pela-porta`, mais os de documentação. PR #105 mesclado no commit `3a0ef750` em 30/11/2026 às 16:37 (-03); deploy confirmado por
`/api/saude`: ok · versão 1.77.0 · commit `3a0ef75`. Applies `0213`–`0216`, um a um e com o texto exato: ensaio às 16:10–16:14 (-03), produção às
16:20–16:23; depois de cada um, o md5 do `prosrc` e do comentário = o do arquivo. A prova com a senha de prova (criada por `senha_acesso_criar`,
usada em 3 sessões, todas encerradas, revogada no fim, trilha `senha_criada`/`senha_revogada`; senhas por formato no fim: scrypt 5 ativas e
bcrypt 1 com 0 ativa). Apply da `0217` em 30/11/2026 (ensaio 16:50, produção 16:51). A Parte B do `saude.yml`: resultado no `RELATORIO-F68B.md`.

**Trava.** `isolamento_viewer.sql` V13–V18 (a filial de B, o id de B, a sessão vencida/encerrada/revogada nos pedidos de
leitura, nenhuma pessoa em resposta nenhuma, argumento fora da faixa, o Consolidado de A sem B); `f68b_equivalencia.sql`;
`catalogo_secdef.sql` 4c (nenhuma `relatorio_publico_*` além das 2 portas é executável por ninguém) e
`empresa_no_vocabulario.sql` 5c (as duas peças da contração NÃO existem); `fronteira-viewer.test.ts` estendido (o fecho não
alcança `fonte-operador.ts`; a montagem não importa `@/lib/supabase/*`; nenhuma coluna de pessoa nos corpos; "`abrir` sem
`exception`"); `lista-branca-porta.test.ts` com a seção `leituras`; `confinamento-viewer.test.ts`; `rollback-f68b.test.ts` +
`f68b_rollback.sql`; `viewer-auto-refresh.dom.test.tsx`; o smoke (um pedido de leitura com token inventado → recusa
`sessao`; `/r/<slug>/relatorios/geral` sem sessão → a entrada); oito mutações novas no injetor (teto 197 → 205).

**Reversão.** Revert do PR de código + deploy PRIMEIRO; depois `supabase/rollback/F68B-desfaz.sql` (recria as duas peças
da contração se faltarem; devolve `dados` ao corpo da `0212`; derruba as três auxiliares; `notify pgrst`), que roda ANTES do
`F68-desfaz.sql` em todo roteiro de rollback F62–F68. A contração é irreversível para o DADO sem restaurar do backup — as
peças voltam, vazias. RUNBOOK, Anexo F68B.

**O que esta fase NÃO promete** (PLAN-F68B §10): que o ao vivo caiba nos 3 s com o dobro do dado de hoje; que nenhum nome
passe pelo TEXTO LIVRE; que uma segunda empresa real leia pela porta (a prova é a fixture do CI); que a função as-of não
calcule `colaborador`/`setor` por dentro (calcula; a porta não os seleciona); que o Consolidado do OPERADOR seja de uma
empresa só para quem é membro de duas (é a F70).

**Notas para as fases seguintes.**

- *(Nota F68B → F69.)* **Nesta fase nada mudou na tela de senhas** (`admin/senhas`, `actions/senhas.ts`, `components/admin`:
  diff vazio). Segue para a F69: `listarSenhasAcesso` (`src/lib/queries/admin.ts`) continua sem recorte por empresa e lê pelo
  client administrativo; a plataforma gerindo as senhas de outra empresa; e o formato da senha na UI — conferir o que a tela
  diz da senha contra o que `senha_acesso_criar` recusa de fato (hash bcrypt do `pgcrypto` conferido pelo banco, teto de 72
  bytes, 5 senhas ativas por empresa), porque o texto da tela é do tempo do scrypt e esta fase não o tocou.
- *(Nota F68B → F70.)* O slug da sessão: a página nova lê a empresa de `sessaoDaPorta(slug)` e usa `filialForaDaPorta`, NUNCA
  `empresaDaOperacao()`/`EMPRESA_LEGADA_ID` — a F70 não precisa tocar a porta. Falta a empresa ESCOLHIDA ao criar a senha
  (hoje `empresaDaOperacao()` em `senhas.ts`, operações 3 em diante), e o `caminhoDaPorta(<empresa>, <filial>)` da memória do
  "Ao vivo" recebe a empresa da sessão — um seletor de empresa do operador não muda isso.
- *(Nota F68B → F71.)* O `CLAUDE.md` da RAIZ ficou velho em (SÓ listadas; o arquivo NÃO foi editado aqui): (1) o mapa de
  pastas não tem `src/app/r/**` (a porta pública), e a linha "rotas públicas" cita `relatorios/acesso`, que hoje é só o 308
  para `/r/<slug>/relatorios/acesso`; (2) a lista de `CLAUDE.md` aninhados não tem `src/lib/relatorios/montagem/CLAUDE.md`
  (e a regra "PARE e reporte se a lista não bater" passa a disparar); (3) o parágrafo do "Visualizador": "hash `scrypt`
  **nativo** — proibido lib de hash" (a senha é bcrypt do `pgcrypto`, conferido PELO BANCO; o scrypt das 5 senhas antigas não
  abre mais a porta), "cookie httpOnly, só `/relatorios/**`" (é `wap_porta`, `path: /r/<slug>`, token de sessão do banco
  guardado como sha-256, 24 h), "As queries dele rodam no servidor com o client administrativo (`resolverAcessoRelatorio`)"
  (não rodam: a porta é o client `anon` sem cookie, só as duas funções, e `resolverAcessoRelatorio` perdeu o modo viewer) e
  "esse client e a anon key nunca chegam ao navegador dessa sessão" (a chave `anon` é pública por natureza; o que vale é o
  que ela alcança — exatamente as duas portas; o ADR-002 §21 diz o que muda para quem tem sessão e a chama direto); (4)
  "Modelo de acesso … duas portas" não nomeia a superfície pública por empresa (`anon`, as duas únicas exceções de `anon` da
  base) — "duas portas" ali é login × senha, e a fronteira nova merece uma linha; (5) a regra de componentes poderia ganhar
  a irmã: um módulo de `src/lib/relatorios/montagem/**` nunca importa `@/lib/supabase/*` em runtime, e `src/lib/queries/**`
  segue proibido ao fecho de `/r/**`; (6) fora da raiz, da mesma família: `README.md:26` (a tabela de variáveis) e
  `src/lib/auth/CLAUDE.md:31-33` citavam `VIEW_SESSION_SECRET`/`wap_view` — conferir se os documentos desta fase os
  alcançaram.
- *(Nota F68B → F73.)* A senha SÓ do smoke, agendada: a F68B não tem prova positiva agendada (a senha de prova de 30/11 nasce
  e morre na própria fase), então o smoke de produção só prova as recusas e a entrada; o smoke positivo do ao vivo pela porta
  depende de uma senha bcrypt permanente criada para ele. O WAF para força bruta distribuída continua sendo da F73 — o
  contador só pesa em `abrir`, e o refresh de 60 s não o tranca.

---

*Ficha de origem (F68, 19/11/2026), preservada:*

**Objetivo.** Devolver o relatório ao vivo (`/r/<slug>/relatorios/<filial>`) ao gestor que entra por senha, SEM service role
e sem nome de pessoa, e contrair o que a F68 deixou de pé.

**Por quê.** A F68 entregou a porta com os relatórios gerados; o ao vivo mostra só um aviso, porque ele não cabe numa função
pequena: `getSnapshotRelatorioV2` (`src/lib/queries/relatorios/snapshot.ts`) faz ~25 leituras — 11 em paralelo e 2 depois,
espalhadas por `estoque.ts` (692 linhas), `movimentacoes.ts` (541), `itens.ts` (442), `comum.ts` e `recorte-filiais.ts`, mais
as 7 `rel_*_filiais` — e todas hoje rodam sob o client do operador ou do admin.

**Entra.**

- **O censo das ~25 leituras**, uma a uma, com o destino de cada (bloco de pedido fechado, ou "não computado" quando o bloco
  carrega nome de pessoa).
- **O teto de tempo, medido.** O `anon` tem `statement_timeout` de 3 s. Máximos medidos em produção como `authenticated`
  (19/11/2026): `rel_estoque_asof_filiais` **3.206 ms** (média 126 ms), `rel_saldo_itens_filiais` 1.120,
  `rel_contagem_status_filiais` 1.067, `rel_resumo_filiais` 861, `rel_frescor_itens_filiais` 688, `rel_mov_itens_filiais`
  608, `rel_por_motivo_filiais` 415, `rel_mov_por_mes_filiais` 258 ms. O máximo da primeira passa do teto. A documentação do
  PostgREST (*Hoisted Function Settings*, `db-hoisted-tx-settings`, PostgREST ≥ 12) diz que ele aplica o `statement_timeout`
  posto na FUNÇÃO como configuração da transação, sobrepondo o do papel; ela NÃO diz se isso estende além do teto do papel.
  **Medir no ensaio, como `anon`, antes de contar com isso** — se não estender, o bloco lento é decomposto ou pré-calculado.
- **O desenho proposto.** Os blocos do ao vivo viram pedidos FECHADOS novos de `relatorio_publico_dados`; os blocos com nome
  de pessoa NÃO são computados (não montados e descartados); a lista branca (`lista-branca-porta.ts`) é estendida com a
  trava TS↔SQL de sempre; tudo passa por `relatorio_publico_projetar`. **A prova de equivalência**: o ao vivo do operador ×
  o ao vivo da porta, para as mesmas filiais e o mesmo período, iguais menos os campos de pessoa.
- **A CONTRAÇÃO que a F68 deixou**: `drop` de `registrar_tentativa_senha` e de `senha_tentativas`, com a janela por
  `pg_stat_statements` (zero chamada do `service_role` depois do deploy da `1.76.0`, a partir do T0 de 16 chamadas;
  Skew Protection de 12 h); `VIEW_SESSION_SECRET` sai do ambiente; `view-cookie.ts` e o cookie `wap_view` saem.
- **O `ViewerAutoRefresh`** volta, na árvore `/r/**`, pela porta; e o ramo morto das páginas do operador em
  `(app)/relatorios/**` (os `ehOperador` que só o operador percorre) é limpo.

**Não entra.** A empresa escolhida na UI (F70); a gestão de senhas de outra empresa (F69); o WAF (F73); qualquer campo de
pessoa na porta.

**Entregas.** Migration(ões) com os pedidos novos de `dados` (expansão), a lista branca estendida, `publico.ts` e a rota
`[filial]`, a migration de contração (depois da janela), o roteiro de equivalência, o relatório.

**Pronto quando.** O ao vivo pela porta abre com a senha e iguala o do operador menos os nomes; nenhum bloco passa do teto
de 3 s como `anon` (medido); `isolamento_viewer.sql` estendido verde (a diagonal e a sessão revogada valem para os pedidos
novos); a janela da contração fecha com zero chamada do `service_role`; `VIEW_SESSION_SECRET` fora do ambiente.

**Trava.** `lista-branca-porta.test.ts` e `fronteira-viewer.test.ts` estendidos; a equivalência operador × porta; mutações
no injetor para os pedidos novos; o catálogo de `anon` continua em EXATAMENTE as duas funções.

**Dependências.** F68 (no ar). A contração só depois da janela.

**Risco.** Médio-alto: o ao vivo é a leitura mais cara do produto, agora sob o teto do `anon`, e a lista branca cresce.
Mitigação: medir o teto antes de desenhar; nenhum bloco com pessoa é computado; expandir e só então contrair.

**Reversão.** Pedidos novos: revert do código e `create or replace` da `dados` anterior (a F68 volta ao aviso). A contração
é irreversível sem restaurar do backup — só roda depois da janela e com backup.

---

### F69 — Identidade e governança de contas por empresa

*(Ficha REESCRITA pela F69, 01/12/2026 — executada pela ordem [`prompts/F69-identidade-e-governanca-por-empresa-ultracode.md`](prompts/F69-identidade-e-governanca-por-empresa-ultracode.md),
plano [`PLAN-F69.md`](PLAN-F69.md), migrations `0218`–`0222` (a expansão) e `0223` (a contração), versão `1.78.0`,
relatório [`RELATORIO-F69.md`](RELATORIO-F69.md), evidências em [`f69-evidencias/`](f69-evidencias/). A ficha de origem foi
escrita em 04/09/2026 (com as notas F66B e F67) e está preservada abaixo como "ficha de origem"; as decisões 01/12-1,
01/12-2 e 01/12-3 do Johnny a mudaram: a ficha foi DIVIDIDA em F69 (esta) e F69B (a plataforma fora de `membros`), e a conta
compartilhada ganhou regras próprias.)*

**Objetivo.** Fazer a porta de entrada de gente ser por empresa — os domínios de login como dado do banco, o convite que cria
o vínculo, a conta usada em mais de uma empresa com regra própria — e escopar o segundo módulo sem RLS (`queries/admin.ts`),
**com as duas contas dev ainda em `membros`**.

**A divisão da decisão 01/12-3.** A ficha de origem mandava as contas dev para fora de `membros` nesta fase (nota F66B). O
Johnny dividiu: **F69** é a identidade e a governança; **F69B** (ficha logo abaixo, sem prompt ainda) é a plataforma fora de
`membros` — `e_plataforma()`, `papel_atual()`, as funções de conjunto que 55 policies usam, `existe_outro_admin_ativo` e os 6
vínculos de filial das contas dev. As alternativas descartadas: uma fase só com a plataforma vendo tudo, e uma fase só com a
saída das contas dev adiada para a F73.

**O que entrou (medido — PLAN-F69 §1 a §9).**

- **Os domínios por empresa.** `public.empresa_dominios (empresa_id, dominio)` (PK composta: um domínio pode estar em mais de
  uma empresa; CHECK de forma e teto de 100 caracteres, F66B), RLS ligada **sem policy** (deny-all, como `plataforma_admins` e
  `sessoes_visualizador`), seed da WAP com os três domínios de hoje — as ÚNICAS linhas escritas por migration na fase. O
  casamento é UMA função, `email_casa_dominio(p_email, p_dominio)` (`immutable`, INVOKER, sufixo exato com o `@`, sem
  `like`/`ilike`: `_` e `%` são texto); quem escolhe o CONJUNTO é o chamador (o gatilho: "alguma empresa aceita"; o vínculo,
  a busca e a troca de e-mail: "esta empresa aceita").
- **As leituras de conta por empresa**, todas `security definer`, `search_path = ''`, guarda `e_admin_na(p_empresa)` e recusa
  **42501** (nunca "vazio"): `conta_por_email(p_empresa, p_email)` (a busca sem enumerar o Auth, uma linha), `contas_da_empresa(p_empresa)`
  (e-mail, último acesso e bloqueio dos membros, por junção pontual com `auth.users`) e `senhas_acesso_da_empresa(p_empresa)` (as
  senhas da empresa, sem o hash, com o formato `atual`/`antigo`; a plataforma lista qualquer empresa).
- **O vínculo e a situação.** `vincular_conta(p_empresa, p_alvo, p_papel, p_filiais)` cria a membership NA EMPRESA DO CONVITE
  (cargo + filiais, domínio DESTA empresa, dev só por dev da empresa, nunca o próprio, filiais da empresa) e devolve
  `(tinha_vinculo_ativo, tem_vinculo_ativo)`; `definir_situacao_na_empresa(p_empresa, p_alvo, p_ativo)` desativa/reativa a
  membership pela regra de sempre (`definir_status_usuario`, intocada) e devolve o mesmo par; as duas sob a trava por conta
  (`pg_advisory_xact_lock(hashtext('conta_vinculos'), …)`: duas empresas mexendo na mesma conta ao mesmo tempo, a segunda vê a
  primeira); `conferir_troca_de_email(p_empresa, p_alvo, p_email)` só confere (dev da empresa; conta de outra empresa só a
  plataforma; domínio desta empresa; e-mail livre) — o app só chama o Auth depois.
- **A leitura de perfis por colega.** `perfis_de_colegas()` (definer, `stable`) e o `alter policy "leitura operador" on
  public.profiles using (id = any (array (select public.perfis_de_colegas())))`: quem lê é membro ATIVO; quem é lido é colega,
  mesmo desativado (o histórico precisa do nome de quem saiu), e o próprio leitor está no conjunto. É a ÚNICA policy que a fase
  toca; `profiles` saiu de `k_piso_legada` para `k_piso_colegas` (6a-ter) — **`profiles` não tem mais o piso nem a legada**.
- **O `handle_new_user` em duas etapas** (13/11-2). `0222` (expansão): o domínio pela tabela, `search_path = ''`, mensagem
  "Login restrito …" sem domínio, a membership legada AINDA criada (o app velho grava o cargo por cima). `0223` (contração,
  DEPOIS do deploy e da janela da decisão 4): o gatilho cria só o perfil. Sem a contração, um convite da empresa B criaria a
  conta como operador da WAP — ela não é opcional.
- **`queries/admin.ts` escopado e sem enumerar o Auth.** As 10 exportadas recebem `empresaId: string` como 1º parâmetro, sem
  default; `listUsers` saiu de `src/` (0); `EMPRESA_LEGADA_ID` saiu de `queries/admin.ts` (0); nenhum `auth.admin` ali. A lista
  de usuários lê `membros`/`operador_filiais`/`profiles` pela sessão e `contas_da_empresa`; `listarSenhasAcesso` sai do client
  administrativo (`senhas_acesso_da_empresa`). `idsDeAdminsAtivos` e `getEstadoUsuario` ficam no administrativo, agora com a
  empresa do chamador (a trava do último administrador e o "antes" das travas de autoproteção não dependem de policy).
  Os chamadores passam `empresaDaOperacao()` (catraca, destino F70). `fronteira-admin.test.ts` nasce **allow-list** (decisão 12).
- **O convite e o link pela resposta do banco.** `src/lib/auth/convite.ts` (puro) decide, para a resposta de `conta_por_email`,
  qual caminho a action segue; **busca que falha RECUSA** (falha fechada). Conta nova com domínio aceito aqui → convite +
  `vincular_conta`; domínio NÃO aceito aqui → recusa ANTES de criar a conta; conta só de outra empresa → `vincular_conta` e
  **nenhum link** (01/12-1); conta desta e de outra empresa → link recusado, salvo a plataforma. O "Gerar novo link de acesso"
  passa pelo mesmo módulo. Os dois caminhos que chamam `generateLink('recovery')` o fazem por uma única função, que só aceita uma
  decisão do módulo.
- **O ban só sem vínculo ativo** (01/12-2). `src/lib/auth/conta-compartilhada.ts` (puro): desativar → o Auth só bane quando o banco
  diz que a conta ficou SEM vínculo ativo em empresa nenhuma; reativar ou vincular → só desbane quando a conta NÃO TINHA nenhum;
  resposta ausente → nada, registra a falha e avisa (banir sem saber trancaria a pessoa fora das outras empresas). A troca de
  e-mail segue a regra de conta compartilhada que apagar e encerrar sessões já seguiam (`0189`).
- **As senhas na tela.** A lista mostra o formato (antiga/atual) e diz que a antiga não abre mais; o texto de criar senha bate
  com o banco (8 a 72 bytes, 5 ativas por empresa); o comentário de scrypt velho saiu.
- **As travas e o resto.** `dominios-sql.test.ts` (TS↔SQL; âncora `create or replace function public.handle_new_user`),
  `fronteira-admin.test.ts`, `convite.test.ts`, `conta-compartilhada.test.ts`, os roteiros `identidade_por_empresa.sql` e
  `dominios_login.sql` estendido, `f69_rollback.sql`, e o `F69-desfaz.sql`. O CI ganhou `banned_until` e `last_sign_in_at` em
  `auth.users` (`supabase/ci/bootstrap-auth.sql`).

**As migrations.** EXPANSÃO (antes do deploy): `0218` `empresa_dominios` · `0219` `contas_por_empresa` · `0220`
`vinculo_por_convite` · `0221` `leitura_de_perfis_por_colega` · `0222` `handle_new_user_le_dominios`. CONTRAÇÃO (depois do
deploy, da Skew Protection esgotada e sem convite em voo): `0223` `contracao_handle_new_user`. Funções de `public` 125 →
**133** (+8; `email_casa_dominio` é invoker); `security definer` 74 → **81**; executáveis por `anon` 2 → 2; o advisor
`authenticated_security_definer_function_executable` 42 → **49**.

**As divergências medidas contra a ficha de origem** (fatos 1, 9 e 12 do PLAN-F69): (1) a numeração é `0218`–`0223` e a versão
`1.78.0`, não `0169`–`0170` (a ficha é de 04/09); (2) `queries/admin.ts` tem **10** exportadas (a ficha diz nove) e lê
**oito** relações, com `unidades_apelidos` e `v_estoque_atual` de fora da allow-list da ficha (seis nomes); (3) as contas dev
**não saem de `membros` aqui** — a decisão 01/12-3 as manda para a F69B (o fato 12: das 9 funções com `empresa_legada()` no
corpo, 1 é desta fase, 7 são da F69B e 1 é permanente).

**O que esta fase ACRESCENTOU à ficha** (PLAN-F69 §6): a divisão F69/F69B; o link de acesso e o ban por CONTA (01/12-1,
01/12-2); a troca de e-mail conferida pelo banco; a lista de senhas por empresa com o formato; a régua da lista de usuários por
hash (caminho velho × novo); a leitura de perfis conferida conta a conta; o censo da contração (46 `insert into auth.users` em
35 roteiros, mais `rodar-roteiros.sh`, `seed.ts` e `persona.ts`); e três medições que ninguém tinha feito — o auto-cadastro está
LIGADO nos dois projetos (pendência do Johnny: desligar antes do piloto), o `listUsers` do ensaio está quebrado (conta de
fixture com tokens NULL), e o CI não tinha `banned_until`/`last_sign_in_at`.

**Pronto quando — o estado.** *Entrega real* (`RELATORIO-F69.md`): SHA de código congelado `2b5d658f`, CI verde sobre ele (71
roteiros, 1509 asserções, o injetor 217/217); [PR #108](https://github.com/vmatusita/ti-wap-inventory-control/pull/108); os
applies `0218`–`0222` em 01/12/2026, no ensaio às 11:20–11:24 e em produção às 11:29–11:32 -03; o deploy confirmado por
`/api/saude` com `1.78.0` às 11:50; a `0223` depois da janela, em 04/12/2026, no ensaio às 10:02 e em produção às 10:04; a
régua da lista de usuários depois (página nova = caminho velho, `bfa107a9…`, n 14); o conta a conta depois (divergência 0); a
Parte B sem deriva (só o #84). Os critérios: a lista de usuários igual por hash,
caminho velho × novo (produção `a84105d6…`, n = 14; ensaio `d9ed78f0…`, n = 5); a leitura de perfis igual conta a conta
(produção 14 contas × 17 perfis, divergência 0); as policies fora de `profiles` byte a byte (`d8fb09cd…`); o smoke, o conferidor e
as 13 checagens iguais (o #84 travado: `backup_orfao` 12, `detentor_em_estado_sem_dono` 1, `conflito_entre_filiais` 57);
`identidade_por_empresa.sql`, `dominios_login.sql`, `isolamento_tenant.sql` e `f69_rollback.sql` verdes; `dominios-sql.test.ts`,
`fronteira-admin.test.ts`, `convite.test.ts` e `conta-compartilhada.test.ts` verdes; a asserção de catálogo (D0) de que
`handle_new_user` não tem domínio literal nem `ilike`.

**Trava.** `src/lib/validators/dominios-sql.test.ts` e `supabase/tests/dominios_login.sql` (D0–D5); `src/lib/queries/fronteira-admin.test.ts`;
`src/lib/auth/convite.test.ts` e `src/lib/auth/conta-compartilhada.test.ts` (inclusive a leitura de fonte das actions);
`supabase/tests/identidade_por_empresa.sql` (I1–I24 sem I13, I2b, I23b, E1–E3); `catalogo_policies.sql` (6a-ter), `catalogo_secdef.sql` e
`definer_sem_tenant.sql` (+7 nomes), `integridade_tenant.sql` L4 e `migrations-f38.test.ts` no mesmo commit; `rollback-f69` no
mesmo molde dos anteriores (`f69_rollback.sql`); as mutações novas do injetor (teto 205 → 212).

**Reversão.** Revert do PR de código + deploy PRIMEIRO; depois `supabase/rollback/F69-desfaz.sql` (`0223`+`0222` → `0218`,
inverso do apply), que roda ANTES do `F68B-desfaz.sql` em todos os roteiros de rollback. As memberships criadas por
`vincular_conta` FICAM (são vínculos reais). O `revoke … from service_role` do `handle_new_user` não volta (função de gatilho).
RUNBOOK, Anexo F69.

**Notas para as fases seguintes** estão no fim do "Entra" de cada uma (F70 a F73), datadas "Nota F69, 01/12/2026".

---

*Ficha de origem (04/09/2026, com as notas F66B e F67), preservada — HISTÓRICO, superado pela ficha reescrita acima:*

**Objetivo.** Fazer a porta de entrada de gente ser por empresa, e escopar o segundo módulo sem RLS.

**Entra.**

- **Domínios de login por empresa.** Hoje são três `ilike` literais dentro de `handle_new_user` (a versão viva é a da `0057`, não a `0041` que a doc cita) mais um array em `src/lib/auth/dominios-email.ts`, com o comentário *"mexeu aqui, mexa lá também"* e **nenhuma trava** — num projeto que tem seis travas TS↔SQL desse exato tipo. **Primeiro a trava, depois a tabela:** `empresa_dominios (empresa_id, dominio)`, com o trigger consultando-a. Um `ilike` que sobreviva sem recorte coloca o funcionário do cliente A dentro do cliente B na hora do convite — vazamento de identidade que nasce autorizado.
- **O convite é que cria o vínculo.** Com `membros` (decisão 6), `handle_new_user` deixa de atribuir cargo: ele cria o `profile`, e a linha de `membros` (empresa + papel) nasce do convite. Um mesmo e-mail convidado por duas empresas ganha **duas linhas de `membros` e uma conta só** — que é exatamente o caso `@stefanini.com`.
- **`queries/admin.ts` escopado.** Nove funções leem com service role e **enumeram o projeto Auth inteiro** (`listUsers`, até 10 mil contas). `auth.users` é do PROJETO, não da empresa: não há filtro possível na API, e o recorte tem de ser feito **depois**, em memória, contra `membros` — hoje o código faz o contrário (lê tudo do Auth e junta por id). Toda função recebe `empresaId` **obrigatório**. `perfilPorEmail` é o caso agudo: existe para responder "de quem é este e-mail?" e com N empresas responde sobre contas de outros clientes — reduzir a superfície fazendo a busca partir de `membros`, com `getUserById` (pontual) no lugar da enumeração.
- **A leitura cruzada de perfis, com a distinção fina que vale copiar:** quem LÊ tem de ser membro **ativo**; quem É LIDO continua sendo colega mesmo desativado — o histórico precisa do nome de quem já saiu.
- `fronteira-admin.test.ts` nasce **allow-list** (o tripwire do viewer nasceu deny-list, e é por isso que estava furado): falha em qualquer `.from('X')` fora de `['profiles','membros','operador_filiais','filiais','motivos','senhas_acesso']` e em qualquer `admin.auth.admin.<método>` fora de lista nominal com motivo.

- *(Nota F66B, 12/11/2026 — decisão 3 do Johnny.)* **A saída das duas contas dev de `membros` chega a esta fase**: até a
  F67 elas ficam em `membros` (na F67, `e_dev()` = dev da empresa OU `e_plataforma()`); aqui, com a identidade por empresa,
  elas saem de `membros` e a fase decide quanto a plataforma enxerga.
- *(Nota F67, 13/11/2026 — o que a F67 deixou para cá.)* **A decisão 13/11-1 do Johnny, "dev sou só eu."**, é o insumo da
  saída das contas dev de `membros`: o cargo dev é só dele (as duas contas são dele, uma por máquina) e a plataforma é
  ele — na F67, `e_dev_na(p)` = membro dev ativo de `p` OU `e_plataforma()`, e a Zona destrutiva de qualquer empresa é dele
  por desenho. Aqui a FORMA: dev = plataforma, fora de `membros` (e então a trava do último administrador por empresa —
  `existe_outro_admin_ativo(p_excluindo, p_empresa)`, que hoje conta a plataforma onde ela é membro — decide se a
  plataforma conta). **`handle_new_user`** continua criando a membership nova na LEGADA (a F67 não a tocou). **As linhas
  com destino F69** da tabela-verdade do PLAN-F67 §2: a policy "leitura operador" de `profiles` (na legada EXPLÍCITA
  desde a `0187`) e a lista de usuários/vínculos de `queries/admin.ts` (cinco leituras de `EMPRESA_LEGADA_ID`, contadas pela
  catraca `empresa-legada-catraca.test.ts`). As cinco RPCs de conta JÁ recebem `p_empresa` (F67): a gestão por empresa
  daqui é a da tela e do convite.

**Não entra.** UI (F70).

**Entregas.** Migrations `0169`–`0170`, `src/lib/auth/dominios-email.ts`, `src/lib/auth/convite.ts`, `src/lib/queries/admin.ts`, `src/lib/queries/fronteira-admin.test.ts`, `src/lib/validators/dominios-sql.test.ts`, `supabase/tests/cargo_dev.sql` estendido.

**Pronto quando.** `cargo_dev.sql` verde (admin de A não rebaixa usuário de B; a trava do último administrador é por escopo; a conta de plataforma tem lugar definido nessa conta); um mesmo e-mail com vínculo em duas empresas fictícias opera com cargos diferentes em cada; `dominios-sql.test.ts` verde; `fronteira-admin.test.ts` verde.

**Trava.** As três acima, mais a asserção de catálogo de que `handle_new_user` não contém domínio literal. **Âncora do teste TS↔SQL: `create or replace function public.handle_new_user`, não `function public.handle_new_user`** — a `0038`/`0041` contêm `revoke all on function public.handle_new_user()`, que casaria com a âncora ingênua sem redefinir a função.

**Dependências.** F62, F67.

**Risco.** A conta de plataforma com escopo nulo faz `existe_outro_admin_ativo` recusar tudo (NULL propaga). Mitigação: ela vive em `plataforma_admins`, fora de `membros`, e o caso é explícito no roteiro, escrito **antes** da migration.

**Reversão.** `create or replace` do trigger + `drop table empresa_dominios`.

---

### F69B — A plataforma fora de `membros`

*(Ficha REESCRITA pela F69B, 04/12/2026 — executada pela ordem [`prompts/F69B-plataforma-fora-de-membros-ultracode.md`](prompts/F69B-plataforma-fora-de-membros-ultracode.md),
plano [`PLAN-F69B.md`](PLAN-F69B.md), migrations `0224`–`0229` (a expansão) e `0230` (a contração), versão `1.79.0`,
relatório [`RELATORIO-F69B.md`](RELATORIO-F69B.md), evidências em [`f69b-evidencias/`](f69b-evidencias/). A ficha de origem foi
escrita pela F69 em 01/12/2026 e está preservada abaixo como "ficha de origem". As decisões 01/12-4, 01/12-5 e 01/12-6 do
Johnny fecharam as três coisas que ela deixara em aberto.)*

**Objetivo.** Tirar as duas contas da plataforma de `membros`. A plataforma deixa de ser "membro dev da WAP" e passa a ser só a
plataforma: lê e escreve como dev em toda empresa, sem membership. As duas contas somem da lista Administração › Usuários, o
nome delas continua legível no histórico e elas não contam como administrador de empresa nenhuma.

**As decisões do Johnny que fecham a ficha de origem** (as três que ela deixou em aberto):

- **01/12-4 — A plataforma faz tudo, em toda empresa.** O conjunto da plataforma são **todas** as empresas, como dev (o que
  `papel_na_empresa` já respondia desde a F67). O dia a dia dele na WAP fica igual. Descartada: a conta do dia a dia continuar
  membro da WAP como admin e só a outra virar plataforma.
- **01/12-5 — A plataforma não conta na trava do último administrador.** A trava conta só o `admin` da empresa, **nas três
  camadas** (`existe_outro_admin_ativo` no banco, `eAdminAtivo` na Server Action, `idsDeAdminsAtivos` na UI), **sem o default da
  empresa legada**: escopo nulo dá `false`, e o chamador recusa (falha fechada). Descartada: a plataforma valer como
  administrador de toda empresa, o que deixaria uma empresa sem admin próprio.
- **01/12-6 — O nome da plataforma é legível por todo membro ativo.** Os perfis de `plataforma_admins` entram em
  `perfis_de_colegas()` para quem é membro ativo de qualquer empresa (arquivados inclusive, como o colega desligado). Descartada:
  só nas empresas em que a plataforma é autora de alguma linha (mais restrito e mais caro).

**O que entrou** (PLAN-F69B §2 a §8):

- **A forma da plataforma** (`0224`). `e_plataforma()` = linha em `plataforma_admins` + perfil não arquivado. Sem `membros`, sem
  `empresa_legada()`. Ela sai só por migration ou pelo SQL do painel; arquivar o perfil tira o acesso e mantém o nome legível.
- **O ramo da plataforma** (`0225`). `papel_atual()` devolve `'dev'` para a plataforma ANTES de olhar a membership;
  `empresas_do_membro`, `empresas_de_escrita`, `empresas_de_admin` e `unidades_de_escrita` ganham `union … where
  public.e_plataforma()` (todas as empresas e todas as filiais, inclusive as desativadas). Os ramos de membership ficam byte a
  byte. As 62 policies não mudam de texto: muda o que as funções respondem.
- **O nome legível** (`0226`). `perfis_de_colegas()` com três ramos em `union`: os colegas, como a `0221`; todos, se quem lê é a
  plataforma; os perfis da plataforma, se quem lê é membro ativo de alguma empresa.
- **A trava sem a plataforma** (`0227`). `existe_outro_admin_ativo(uuid, uuid)` por `drop function` + `create or replace`, sem
  default: conta só `admin` ativo, com conta viva, na empresa informada.
- **O cargo dev fora da gestão por empresa** (`0228`). `exigir_gestao_de` e `vincular_conta` recusam conceder `'dev'` e recusam a
  conta de plataforma como alvo, nem a própria plataforma a gere (42501, frases novas); `profiles_guarda_dev` trata a conta de
  `plataforma_admins` como dev.
- **A observabilidade sem a legada** (`0229`). `dev_checagens_integridade`, `ultima_migracao_aplicada`,
  `checagens_integridade_resumo`, `ledger_de_migracoes` e a peça 7 de `checagens_integridade_nucleo` perdem `empresa_legada()`.
  Depois dela nenhuma função de `public` CHAMA a legada; só duas a carregam como literal, e são permanentes.
- **A contração** (`0230`, `DESTRUTIVA`, só depois do deploy, da janela de 12 h e da simulação). Apaga as memberships e os
  vínculos de filial das contas de `plataforma_admins`, com o backup por coluna em `backups_migration` antes, num único bloco
  `do`. Reescreve `membros_guarda_dev` (recusa membership para conta de plataforma), cria o gatilho simétrico em
  `plataforma_admins` (recusa tornar plataforma quem é membro) e põe o CHECK `membros_sem_cargo_dev` (`papel <> 'dev'`). Os dois
  gatilhos tomam a mesma trava por conta (`pg_advisory_xact_lock`) contra a corrida entre as duas tabelas.
- **O app.** O `getOperador` lê o cargo por `papel_na_empresa` (a mesma fonte das guardas): sem isso, o app expulsaria a
  plataforma no instante da contração. `CARGOS_CONCEDIVEIS` (admin, operador, consulta) no seletor, no convite e na edição;
  `PAPEIS` continua o cargo de navegação, com `'dev'`. O seed cria a persona de plataforma sem membership.
- **O rollback em DOIS arquivos**: `supabase/rollback/F69B-1-desfaz-contracao.sql` e `F69B-2-desfaz-expansao.sql`.

**Os números medidos** (04/12/2026, antes de qualquer apply — [`f69b-evidencias/antes/antes-04-12.txt`](f69b-evidencias/antes/antes-04-12.txt);
só contagem, cargo, nome de esquema e hash):

| | produção | ensaio |
|---|---|---|
| ledger | 207 (a `0223` é a última) | 220 |
| funções de `public` · `security definer` · executáveis por `anon` | 133 · 81 · 2 | 133 · 81 · 2 |
| md5 do TSV de funções · das 116 fora da fase | `b7f06929…` · `503480b5…` | iguais |
| policies · md5 de `qual`/`with_check` | 62 · `4b479600…` | iguais |
| perfis · contas · memberships | 17 (3 arquivados) · 14 · 17 (dev 2, admin 2+1 inativo, operador 5+2, consulta 5) | 5 · 5 · 5 |
| `plataforma_admins` · vínculos de filial (os da plataforma) | 2, as duas com membership dev · 25 (6) | 0 · — |
| dev fora da plataforma · admins ativos da WAP | 0 · 2 | — · 1 |
| a régua da lista de usuários (`k4`) | n 14 `2c042470…`; sem as 2 da plataforma, n 12 `3de1f4ec…` | — |
| a visão conta a conta | 14 contas × 23 tabelas + 2 buckets, `5ef44fe0…`, autor ilegível 0 | 5 contas, `a12e3b48…`, autor ilegível 0 |
| as 13 checagens | `backup_orfao` 12 · `arquivo_termo_orfao` 3 · `conflito_entre_filiais` 56 · `detentor_em_estado_sem_dono` 1 · nove 0 | `operador_sem_filial` 1 · doze 0 |
| advisors de segurança | 8 INFO · 49 + 2 + 1 WARN · 0 ERROR | iguais |

A contração apaga **8 linhas** (2 memberships e 6 vínculos), guardadas em **42 pares** por coluna (2 × 6 + 6 × 5); `membros` 17 → 15,
`operador_filiais` 25 → 19, `backups_migration` 0 → 42. Sem a decisão 01/12-6, 1.071 linhas de autoria ficariam com autor
ilegível; com ela, 0.

Depois dos applies (medido no fecho, 07/12):
- funções · definer **134 · 82** nos dois bancos, com o TSV `04eeaf32…` igual nos dois;
- o ledger: produção 214 e ensaio 227, o último `contracao_plataforma_fora_de_membros`;
- a visão conta a conta das 14 contas `5ef44fe0…` = o antes, divergência 0;
- a régua da lista **n 12 · `3de1f4ec…`**, a de antes menos as 2;
- as 13 checagens iguais, e os advisors iguais;
- o teto do injetor 225, medido no CI do PR #110.

**As divergências medidas contra a ficha de origem** (PLAN-F69B §1, §6 e §14):

1. **O `getOperador` lê `membros`** e expulsaria a plataforma na contração. Daí a janela de 12 h depois do deploy (o molde da F67C
   e da F69) e o `getOperador` no deploy. É o achado maior da fase.
2. **O rollback é em dois arquivos, e a ordem depende do estado.** A ficha dizia "revert do PR + `F69B-desfaz.sql`". Com a contração
   aplicada, o app VELHO tranca a plataforma fora; o inverso exato do apply é: desfazer a contração, revert e deploy, desfazer a
   expansão. A parte 1 consome os pares de `backups_migration` (reaplicar a `0230` repetiria a chave); a parte 2 recusa
   (`F69B_DESFAZ_2`) se alguma conta de plataforma viva estiver sem membership ativa na legada.
3. **A contração é um único bloco `do`.** O CI aplica cada arquivo em autocommit (`psql -f` sem `-1`), e o classificador reprova o
   bloco canônico de backup antes de um `DELETE`: a forma é o CTE de um comando só (backup + apagar), dentro do `do`, com a trava
   das duas tabelas, a janela oficial e duas pós-condições.
4. **Os ramos de membership ficam byte a byte** (a decisão 2 dizia "tirar o `'dev'` das listas"): as funções só GANHAM o ramo da
   plataforma. O `'dev'` das listas fica como código morto depois do CHECK, e as âncoras das mutações seguem únicas.
5. **A ACL das recriadas repete a da migration de origem** (no-op nos três bancos); o revoke dos quatro papéis vai onde há
   `drop` (`existe_outro_admin_ativo`) e na função nova. O `search_path ''` entra em oito das recriadas.
6. **`e_dev()` não existe** desde a F67; `empresas_com_modelo_de_termo` não chama a legada, carrega o literal (a catraca tem dois
   predicados); `e_admin()` decide 20 policies, não 24; os termos têm duas colunas de autoria; a persona dev do seed é `seed.dev`,
   não a do smoke.
7. **O `existe_outro_admin_ativo` perde o default** (a ficha dizia só "sem o default legado"): a assinatura muda, então é
   `drop` + `create`, e o `db:types:diff` não vê a perda do default (o `database.ts` foi ajustado à mão).
8. **Mais do que a ficha pedia:** o cargo dev fora da gestão por empresa (a lista concedível, o convite, as RPCs, o CHECK), a
   recusa estrutural de membership para conta de plataforma (os dois gatilhos), a simulação da contração em produção numa
   transação desfeita, e a régua "a lista de antes menos 2".

**Não entra.** A escolha da empresa na tela (F70); o piso (F72); a segunda empresa real (F73); conta de plataforma nova; o código
morto do `'dev'` em `apagar_usuario`, `definir_papel_usuario` e `definir_status_usuario`, e a frase "do sistema" da trava (backlog);
revogar o DML do `service_role` em `plataforma_admins` (backlog: quando o seed escrever pela conexão SQL).

**Pronto quando — o estado.** *Entrega real* (preenchida no fecho, ✅ **fechada em 07/12/2026**):
- o SHA de código congelado `5828c87a`, com CI verde sobre `6fc1363d`;
- as migrations `0224`–`0229` no ensaio e em produção em 04/12, 12:41–12:55;
- o deploy com `/api/saude` em `1.79.0` · `0d1bf94` em 04/12, 13:04;
- a simulação da contração sem divergência em 07/12, 13:37;
- a `0230` nos dois bancos em 07/12 (ensaio 13:35 com 0 linhas, produção 13:39 com 2 + 6 linhas e 42 pares);
- a tag `v1.79.0` no merge do PR de documentação.

Critérios: a visão conta a conta das 14 contas
igual antes e depois (divergência 0, as 2 da plataforma inclusive); 0 autor ilegível; a lista de usuários igual à de antes menos
as 2 linhas; as 13 checagens iguais (o #84 travado); a plataforma lê e escreve nas duas empresas fictícias do CI e um membro de A
lê o nome dela e não lê perfil de B; a trava recusa rebaixar o único admin; as catracas (a da legada, as três camadas da trava, os
cargos concedíveis) verdes; o ciclo do rollback aplicado → desfeito → reaplicado verde.

**Trava.** O roteiro novo `supabase/tests/plataforma_sem_membership.sql`; `cargo_dev.sql`, `cargo_por_empresa.sql`,
`cargo_equivalencia.sql`, `identidade_por_empresa.sql` e `isolamento_tenant.sql` reescritos para a plataforma sem membership
(`pg_temp.plantar_plataforma`); `catalogo_secdef.sql` (81 → 82), `integridade_tenant.sql` L4, `kit_motivo_da_empresa.sql` C8a;
`f69b_rollback.sql` e `rollback-f69b.test.ts`; as catracas de mesa `legada-no-sql.test.ts`, a das três camadas da trava e a dos
cargos concedíveis; as mutações novas do injetor (m1–m7) e a reescrita das que mutavam as funções recriadas.

**Reversão.** A ORDEM depende do estado (RUNBOOK, Anexo F69B). Com a contração aplicada: `F69B-1-desfaz-contracao.sql` pelo SQL
do painel; revert do PR de código e deploy; `F69B-2-desfaz-expansao.sql`; e só então, se for o caso, o `F69-desfaz.sql`. Só com a
expansão: revert e deploy, `F69B-2`, e o `F69-desfaz.sql` se for o caso. As duas partes rodam ANTES do `F69-desfaz.sql` em todos
os roteiros de rollback.

**Notas para as fases seguintes** estão no fim do "Entra" de cada uma (F70 a F73), datadas "Nota F69B, 04/12/2026".

---

*Ficha de origem (escrita pela F69 em 01/12/2026), preservada — HISTÓRICO, superado pela ficha reescrita acima:*

*(Ficha NOVA, escrita pela F69 em 01/12/2026 — a segunda metade da ficha F69 original, pela decisão 01/12-3 do Johnny. Sem
ordem de serviço ainda: o prompt é próprio, depois da F69 no ar. Cobre a decisão 19 do [`PLAN-F69.md`](PLAN-F69.md).)*

**Objetivo.** Tirar as duas contas dev de `membros` — a plataforma deixa de ser "membro dev de uma empresa" e passa a ser só
a plataforma —, dizendo exatamente o que a plataforma enxerga e como a trava do último administrador a trata.

**Entra.**

- **A saída das duas contas dev de `membros`.** Hoje (medido em 01/12/2026) `plataforma_admins` tem 2 contas, as duas dev, e as
  duas são membros dev da WAP; os 6 vínculos de filial delas são os 6 dos 25 de produção. O cargo dev é só do Johnny (13/11-1).
- **`e_plataforma()` sem membership.** A função hoje (corpo da `0154`) exige linha em `plataforma_admins`, perfil vivo E
  membership ativa na empresa legada (`empresa_legada()` no corpo); ela passa a decidir só por `plataforma_admins` + perfil
  vivo, sem passar por `membros`. Com ela mudam as 4 funções que a citam: `papel_na_empresa`, `apagar_usuario`,
  `encerrar_sessoes_usuario`, `registrar_limpeza_termos_sem_linha`.
- **O que a plataforma vê.** `papel_atual()`, `perfis_de_colegas()` e as quatro funções de conjunto de que 55 policies
  dependem (`empresas_do_membro`, `empresas_de_admin`, `empresas_de_escrita` e a quarta — o censo da F69B as lista do catálogo):
  hoje a conta dev lê porque é membro; sem a membership, a decisão de quanto a plataforma enxerga é desta fase (o conjunto da
  plataforma = todas as empresas, ou nenhuma até a F70 escolher).
- **`existe_outro_admin_ativo` sem o default legado, e o lugar da plataforma nessa conta.** A trava do último administrador
  (12/11-3: as contas dev CONTAM enquanto forem membros) muda de forma: a plataforma conta ou não conta, escrito ANTES da
  migration, com o caso de escopo nulo (NULL propaga e faz a função recusar tudo) provado no roteiro.
- **`membros_guarda_dev` e o cargo dev.** O gatilho que guarda o cargo dev em `membros` e a regra "ninguém age sobre o próprio
  acesso, nem o dev" se reescrevem para o mundo em que a plataforma não é membro.
- **Os 6 vínculos de filial das contas dev** vão para `backups_migration` (F63) ANTES de serem apagados.
- **As 7 funções de observabilidade com a legada no corpo** (`e_plataforma`, `existe_outro_admin_ativo`,
  `dev_checagens_integridade`, `ultima_migracao_aplicada`, `checagens_integridade_resumo`, `ledger_de_migracoes`,
  `checagens_integridade_nucleo` — fato 12 do PLAN-F69; a oitava função com `empresa_legada()`, `empresas_com_modelo_de_termo`,
  é permanente) perdem a legada: a plataforma lê a observabilidade do SISTEMA, não de uma empresa.
- **O nome das contas de plataforma na leitura de perfis.** Hoje as contas dev são "colegas" de todo mundo da WAP por serem
  membros; sem a membership, o nome delas some da leitura por colega — e o histórico (autoria de movimentações, termos,
  anotações, trilha) precisa continuar mostrando quem foi. Decidir: policy/extensão de `perfis_de_colegas()` que inclua os
  perfis de plataforma, ou autoria resolvida por outro caminho.
- **O seed e as personas** (`scripts/seed.ts`, `scripts/smoke/persona.ts`) que criam as contas dev como membros.
- **O que a F69 deixou pronto:** `conta_por_email` já devolve `alvo_plataforma` (a busca por e-mail e o link de acesso tratam a
  conta de plataforma à parte); `vincular_conta` e a busca aceitam a plataforma pelo `e_admin_na`/`e_dev_na` — o recorte por
  empresa da plataforma está no `papel_na_empresa`, que já passa por `e_plataforma()` —, de modo que a F69B muda a FORMA da
  plataforma sem mexer na regra do convite.

**Números de hoje** (PLAN-F69 §1 e §10): `plataforma_admins` 2 (as duas dev) em produção e 0 no ensaio (o ensaio não tem
plataforma: toda prova de plataforma é de CI); 6 vínculos de filial das contas dev entre os 25 de produção; 62 policies; 55 com
função de conjunto; e, depois da F69, 133 funções em `public` (125 + 8), 81 `security definer`.

**Não entra.** A escolha da empresa na tela (F70); o piso (F72); a segunda empresa real (F73); qualquer conta dev nova.

**Entregas.** Migrations de expansão e (se a forma exigir) contração, `supabase/rollback/F69B-desfaz.sql`, `supabase/tests/`
(um roteiro de plataforma sem membership; `cargo_dev.sql` e `identidade_por_empresa.sql` estendidos), os roteiros de rollback
(o `F69B-desfaz.sql` antes do `F69-desfaz.sql`), `scripts/seed.ts`, `scripts/smoke/persona.ts`, `docs/RUNBOOK-BANCO.md`
(Anexo F69B), `ADR-002`.

**Pronto quando.** As duas contas dev fora de `membros` com a plataforma lendo e operando o que a decisão disse; as 4 policies
e as funções de conjunto provadas conta a conta (como a F69 fez com `profiles`); `existe_outro_admin_ativo` com o caso da
plataforma escrito e provado; os 6 vínculos em `backups_migration`; as 7 funções sem a legada (a catraca zerada nelas); as 13
checagens e o smoke iguais; nada muda para quem opera a WAP.

**Trava.** Um roteiro novo da plataforma sem membership; `catalogo_secdef.sql`/`catalogo_policies.sql` atualizados no mesmo
commit; a catraca `empresa_legada` sem os 7 nomes; um teste de mesa de que nenhuma função de `public` cita `empresa_legada()`
fora da permanente.

**Dependências.** F69 (no ar, com a contração aplicada), F67.

**Risco.** Alto no banco, baixo no app: 55 policies dependem das funções de conjunto, e uma plataforma que de repente não
enxerga nada trava o Johnny fora do próprio sistema. Mitigação: expandir e contrair; provar a leitura conta a conta ANTES de
tirar a membership; manter uma conta dev com acesso garantido até a última prova; o `F69B-desfaz.sql` devolve a membership e o
vínculo de filial dos backups.

**Reversão.** Revert do PR + `F69B-desfaz.sql` (recria as memberships e os 6 vínculos a partir de `backups_migration`, devolve
os corpos de `e_plataforma` e das funções de conjunto). Roda ANTES do `F69-desfaz.sql`.

---

### F70 — A empresa da sessão ✅ (07/12/2026, v1.80.0)

*(Reescrita em 07/12/2026: a ficha de origem, "A camada de UI multiempresa", virou três — F70, F70B, F70C. O texto de origem
fica no fim desta seção, como registro. Plano: `docs/PLAN-F70.md`; ata: `docs/DECISOES.md`, 2026-12-07 · F70.)*

**Objetivo.** O app deixa de supor a empresa legada: a empresa da tela é a ESCOLHIDA da sessão, decidida pelo banco, e
nenhuma tela mistura duas empresas.

**Entra.**

- **A função `contexto_da_sessao(p_empresa)`** (`0231`): uma linha por empresa que a sessão alcança (`empresas_do_membro()`:
  a membership ativa, ou a plataforma em todas), com o cargo nela (`papel_na_empresa`) e UMA escolhida — `p_empresa` se for
  alcançável, senão a primeira (`created_at`, `id`). Sem empresa, zero linhas. `stable`, `security definer`,
  `search_path = ''`, só `authenticated`.
- **O cookie `empresa_escolhida` só SELECIONA:** gravado só pela action `escolherEmpresa` depois de o banco confirmar,
  apagado só pelo logout, lido só por `src/lib/empresa/contexto.ts`, nunca pelo `proxy.ts`. O forjado cai na primeira.
- **`contextoDoApp()` com três desfechos** (ok, sem empresa, falha) e a empresa da sessão nos 66 usos de
  `empresaDaOperacao()`: as guardas devolvem `{ papel, empresaId }`, a action usa a empresa da guarda; a escrita por filial lê
  o cargo na empresa das filiais e recusa o lote com duas empresas; a empresa do render viaja com o formulário e a troca em
  outra aba recusa a gravação.
- **O recorte da empresa:** a vista `todas` continua na tela, e a consulta ganha a igualdade de empresa (`daEmpresa`), o `in`
  das unidades da escolhida (as views) ou `eq('empresa')` (os conflitos). Os leitores de filiais, a fonte do relatório (o
  Consolidado), os catálogos, a busca e as sugestões, o painel, o gerado aberto, o tempo real, o backup do import, o `/dev` e
  a Zona destrutiva pela escolhida.
- **`v_estoque_atual`** (`0233`) e **`v_pendencias`/`v_fila_pendencias`** (`0234`) com `filial_id` no fim; a fila e os
  conflitos filtram por id.
- **Os 5 índices de lista** (`0232`), com `empresa_id` na frente e a ordem da lista em seguida.
- **O seletor "Empresa"** (só com 2+ empresas) e **o aviso de registro de outra empresa** ("Este registro é da …" + "Abrir na
  …", nenhum campo do registro); a metadata com a mesma regra; `Permissoes.empresaId` e `podeLer` com corpo; a chave do
  navegador pelo slug da escolhida (a WAP continua `'wap'`).

**Não entra.** A cara da empresa (F70B); a governança na tela (F70C); a porta pública (F68/F68B, intocada); `?empresa=` na
URL; a segunda empresa real (F73).

**Entregas.** `src/lib/empresa/{contexto,igualdade,recorte,registro,destino-da-troca}.ts`, `src/lib/actions/empresa.ts`,
`src/components/layout/{seletor-empresa,registro-de-outra-empresa}.tsx`, as migrations `0231`–`0234`,
`supabase/rollback/F70-desfaz.sql`, os roteiros `contexto_da_sessao.sql`, `planos_listas_f70.sql` e `f70_rollback.sql`, as
travas da §5 do PLAN.

**Pronto quando.** Um membro que alcança duas empresas troca entre elas e nenhuma tela mostra dado misturado; o forjado cai na
primeira; para a WAP (uma empresa só) nada muda na tela.

**Trava.** A catraca da sessão (zero `empresaDaOperacao(`); a trava "sem mistura"; o leitor direto por empresa; a empresa do
render; o forjado em `isolamento_tenant.sql`; os planos pelo nome do índice; o injetor (229).

**Reversão.** Revert do PR e deploy PRIMEIRO; depois `supabase/rollback/F70-desfaz.sql` (RUNBOOK, Anexo F70).

### F70B — A cara da empresa ✅ (08/12/2026, v1.81.0)

*(Reescrita em 08/12/2026: a ficha de origem era um parágrafo ("A marca por empresa onde o cliente a lê") e fica no fim desta
seção, como registro. Plano: `docs/PLAN-F70B.md`; ordem: `docs/prompts/F70B-cara-da-empresa-ultracode.md`; ata:
`docs/DECISOES.md`, 2026-12-08 · F70B.)*

**Objetivo.** A segunda das três em que a decisão 07/12-1 dividiu a F70: o app mostra a cara da empresa ESCOLHIDA onde o
cliente a lê, com o banco como fonte de cada resposta, e **nada muda para quem opera a WAP**.

**Entra.**

- **A sigla por empresa** (`0237`): `empresas.sigla text not null`, CHECK `^[A-Z][A-Z0-9]{1,5}$`, sem default permanente. Chip,
  título da aba, descrição e os exemplos de patrimônio saem dela. O nome do sistema ("Estoque TI") e o crédito são do produto.
- **A função nova do contexto** (`0238`): `contexto_com_marca(p_empresa)` devolve, por empresa alcançável, as cinco colunas da
  `contexto_da_sessao` mais `sigla`, `cor_acento`, `patrimonio_digitos` e `emite_termo` (lida de `empresas_com_modelo_de_termo()`,
  nunca copiada). O app troca para ela; a antiga fica para o app velho (a janela) e sai na **contração planejada** (`0241`, PR
  próprio `f70b-contracao`, depois do deploy).
- **A cor só na moldura** (decisão 08/12-1): `--marca-acento`/`--marca-acento-texto`, escritos por um `<style>` de servidor
  (`MarcaDaEmpresa`) só com a SAÍDA de `derivarCoresDaMarca` (`src/lib/identidade/cor.ts`): três pares (acento × cromo ≥ 3:1;
  texto × acento ≥ 4,5:1; texto × acento a 90% ≥ 4,5:1) medidos no hex final, por busca binária em OKLCH com matiz preservado. A
  WAP passa pelo mesmo caminho (`#eda100`, texto preto). Seis arquivos da moldura, nove usos; o resto de `brand-amarelo` (conteúdo,
  gráficos) não muda.
- **A porta com a marca do endereço** (`0239`): pedido `marca` em `relatorio_publico_dados` (slug → sigla, nome, cor), layout novo
  `src/app/r/[empresa]/layout.tsx`. Nenhuma função `anon` nova.
- **A régua do patrimônio por empresa**: `patrimonio_digitos` da LINHA da empresa, em todo validator, prévia, busca e no import;
  as funções de `patrimonio.ts` recebem um `FormatoPatrimonio` sem padrão (`formatoPatrimonio(digitos, sigla)`).
- **O termo na tela**: o botão "Gerar termo" some para a empresa sem modelo e o fluxo explica por quê
  (`MSG_TERMO_INDISPONIVEL`, a frase do gatilho da `0192`); a fonte é `emite_termo` do contexto.
- **As frases da empresa** (o censo da F61, 27 literais em 18 arquivos): cada uma com destino; para a WAP todas saem iguais.
- **O que a F70 deixou aqui**: a trava 8 por CONSULTA (AST) e não por declaração; as views de colaboradores por empresa
  (`0240`: `textos_de_colaboradores_por_empresa()` invoker, `v_colaboradores_textos` sobre ela, `v_colaboradores_consolidacao_por_filial`);
  as exceções por arquivo COM contagem da trava "sem mistura"; o gatilho do seletor no topo em 32 px.

**Decisões do Johnny (08/12/2026).**

1. **(08/12-1) A cor por empresa entra, só na moldura.** Chip, topo e destaques da marca; selos, âmbar de pendência, vermelho
   destrutivo e gráficos não mudam. Descartado: cortar a peça e manter o amarelo para todas.
2. **(08/12-2) "Filial" continua "filial" para todas as empresas.** Nenhum texto de tela, ajuda ou mensagem muda (a troca custaria
   578 ocorrências e 426 asserções da ajuda e não tem pedido de cliente); volta à mesa na F71, com a spec.
3. **(08/12-3) O crédito "Desenvolvido por vmatusita" aparece em todas as empresas.** É a assinatura do produto. Descartado:
   configurável por empresa; só na WAP.
4. **(08/12-4) As telas sem sessão mostram a marca da WAP até a F73.** Login, definir senha, confirmar e-mail, `not-found` e erros
   da raiz. A porta `/r/<empresa>`, que sabe a empresa pelo endereço, mostra a marca dela. Descartado: a marca neutra do produto; a
   última empresa do aparelho.

**Divergências da ficha de origem e da ordem** (cada uma na ata e no `PLAN-F70B.md`):

- **A máscara só no TypeScript.** A ficha de origem pedia a régua "consumida pela RPC" e um "CHECK de formato na coluna". Fica a
  decisão 5 da F56: o formato do patrimônio é monopólio do TS (`patrimonio-sql.test.ts` exige o texto da régua em `deparas.ts`); o
  banco só barra sanidade (1–12). A régua vem da linha da empresa (o contexto), nunca de parâmetro nem de entrada.
- **A sigla é coluna nova**, não `config` (a sigla precisa do CHECK de forma, e `config` é objeto livre). A `0237` usa o default
  literal do `add column` e o derruba no mesmo arquivo, com um `do` de pré-condição (uma empresa só); não é backfill de negócio.
- **O exemplo de patrimônio usa a sigla**, não "o primeiro prefixo da empresa": `import_prefixos_patrimonio` não tem ordem, e o
  primeiro da WAP seria `LEA`, mudando toda mensagem da WAP. O motor do import segue com `prefixos[0]`, como hoje.
- **A porta ganha a marca**, que a ficha de origem não previa (a porta já sabia o nome da empresa pelo endereço desde a F68, não a
  cor nem a sigla). O layout da porta NÃO chama `notFound()` (o `not-found` do segmento não pega o que o layout do mesmo segmento
  lança): slug inexistente fica sem `<style>` e quem decide o 404 é a página.
- **Os dois consumidores da `Marca` que a ordem listava** (`casco-de-autenticacao`, `acesso-form`) usam a `Marca` com o padrão,
  não a função de identidade; as telas sem sessão seguem assim por decisão (08/12-4).
- **A régua de tempo** usa o "antes" de HOJE (459,3 ms), não o da v1.80.1 (410 ms): o ar de 08/12 estava mais lento com o mesmo
  código.
- **O que a F70 deixou** entrou aqui (a F70 o listou como backlog): trava 8 por consulta (`TETO_DAS_LACUNAS` de 2 para 0, a
  categoria `VIEW_SEM_EMPRESA` saiu, as exceções restantes contadas), views por empresa, exceções da "sem mistura" por arquivo.

**Números medidos** (08/12/2026; mesa e prévia — o que depende de CI, dos dois bancos ou de produção, preenchido no fecho com o `RELATORIO-F70B.md`):

- **Contraste da moldura:** 168 linhas medidas em 4 empresas × 2 temas, 0 reprovadas (`docs/f70b-evidencias/depois/contraste-moldura.json`).
  A WAP: texto 9,70:1 (hover 8,06:1), acento sobre o cromo 8,73:1 — os de antes. Fictícias: Alfa (`#2a0a6b` no banco, escura demais,
  sai `#6152b2` com texto branco: 6,25:1, anel 3,02:1), Beta (`#f4f0ff`, sai como veio, texto preto 18,75:1), Gama (`#b0602a`, sai como
  veio, texto branco 4,61:1, anel 4,10:1).
- **A derivação:** varredura de 6.096 cores (o cubo sRGB de passo 17, 4.096, mais 2.000 de semente fixa), nos dois temas; os 30
  casos de `cor.test.ts` em 1,5 s (alvo < 5 s).
- **Nada muda na WAP (pixel):** a prévia `previa-f70b.tsx` antes × depois, 72 comparações, 0 reprovações (zero pixel fora do
  antialias; o maior desvio, 16 níveis de um canal, só em contorno de texto no menu e na entrada da porta em 390 px);
  `docs/f70b-evidencias/depois/comparacao-wap.txt`.
- **Mesa PGlite (PG 17.5):** `contexto_com_marca` 28 asserções, `porta_marca` 8, `colaboradores_por_empresa` 7, `isolamento_tenant` 55
  (98 no total, 0 problemas); as cinco mutações do injetor DETECTADAS (`docs/f70b-evidencias/E-injetor/mesa-pglite.txt`); teto do
  injetor 229 → 234.
- **As travas nasceram vermelhas** (`docs/f70b-evidencias/B-travas/`): 17 das 19 nasceram vermelhas antes do código; `sem-mistura` e
  `sem-sessao` nasceram verdes (travam o que já era verdade).
- **A trava 8 por consulta:** 89 exceções contadas (94 leituras) depois da leitura por AST; as duas de colaboradores foram corrigidas.
- **Linha de base:** 324 arquivos, 10.002 casos antes; depois 340 arquivos, 10.339 casos (`RELATORIO-F70B.md` §10.2).
- **Os dois bancos depois do apply:** funções 135 → 137 (`contexto_com_marca` e
  `textos_de_colaboradores_por_empresa`), `security definer` 83 → 84, advisor
  `authenticated_security_definer_function_executable` 50 → 51 (cresce pelo desenho; 50 de novo depois da contração `0241`), `anon` = as duas da
  porta (igual); a visão conta a conta (divergência 0); as views de colaboradores (contagem e hash iguais às do "antes").
- **A régua de tempo** (escrita antes de medir): mediana dos p50 logados antes 459,3 ms; depois ≤ 528 ms (1,15×) e nenhuma rota com
  p50 > max(1,30 × o dela, o dela + 150 ms); depois 451,3 ms, nenhuma rota acima do teto (08/12, 14:26–14:28).

**Não entra.** A governança na tela (F70C); a spec e o `CLAUDE.md` da raiz (F71); a segunda empresa real e a decisão sobre as telas
sem sessão (F73); tela de edição de sigla, cor ou régua (não há: é migration, RUNBOOK, Anexo F70B); a cor da empresa fora da moldura;
"unidade" no rótulo (08/12-2); a dívida de contraste dos usos de conteúdo (10–13, 19 e 20–22 do §2.2 do PLAN: o amarelo da casa sobre o
claro, 2,17:1 contra 3:1 exigido) vai para o backlog com o número.

**Entregas.** As migrations `0237`–`0240` e a contração `0241` (PR #116); `supabase/rollback/F70B-desfaz.sql`; os
roteiros `empresa_sigla.sql`, `contexto_com_marca.sql`, `porta_marca.sql`, `colaboradores_por_empresa.sql` e `f70b_rollback.sql`;
`src/lib/identidade/{cor,sistema}.ts`, `src/lib/empresa/identidade.ts`, `src/lib/termos/disponibilidade.ts`, `src/lib/patrimonio.ts`,
`src/components/layout/{marca,marca-da-empresa,app-header}.tsx`, `src/app/r/[empresa]/layout.tsx`; as travas do §2.6 do PLAN; as
prévias `scripts/design/previa-f70b.tsx` e as fotos em `docs/f70b-evidencias/`; a ata, a emenda F70B da `MATRIZ-REGRAS.md`
(R-ACC-199 a R-ACC-206), o ADR-002 §25 e o Anexo F70B do RUNBOOK.

**Pronto quando.** Para a WAP, o pixel, o título, os textos, a régua de 7 e os termos são os de antes; para uma empresa fictícia
com cor, sigla e régua diferentes, o topo, a aba, os exemplos e o botão de termo mostram a dela, com todo par de contraste
passando no hex final; uma cor malformada no banco não chega ao CSS; a empresa sem modelo não vê o botão "Gerar termo"; a
porta de um endereço mostra a marca do endereço.

**Trava.** A derivação (`cor.test.ts`); a moldura × língua funcional (`moldura.test.ts`); a identidade por empresa e a réplica da
`sem-wapismo` para `src/**` (`sem-sigla.test.ts`); as telas sem sessão sem contexto (`sem-sessao-sem-contexto.test.ts`); a catraca da
régua (`patrimonio-regua.test.ts`); o termo (`disponibilidade.test.ts`); a trava 8 por consulta e a "sem mistura" por arquivo; os cinco
roteiros SQL e as cinco mutações do injetor (234).

**Reversão.** O app PRIMEIRO (revert do PR e deploy), depois `supabase/rollback/F70B-desfaz.sql`, que roda ANTES do `F70-desfaz.sql`
(RUNBOOK, Anexo F70B). Com a contração `0241` aplicada, o bloco 1 do arquivo roda antes de tudo.

**Notas.** Para a F70C, a F71 e a F73: nas fichas de cada uma, no fim, como as das fases anteriores (*Nota F70B, 08/12/2026*).

**Pronto quando — o estado.** *Entrega real* (`RELATORIO-F70B.md`, ✅ **fechada em 08/12/2026**):
- o SHA de código congelado `d372078a`, com CI verde sobre `5d344834`;
- as migrations `0237`–`0240` no ensaio (13:45–13:51) e em produção (13:54–13:58), com o conta a conta em divergência 0;
- o merge do #115 e o deploy, com `/api/saude` em `1.81.0` · `92aa63a` às 14:23:55; o smoke com os marcadores da WAP;
- a contração `0241` no ensaio às 15:00:47 (Δ 0) e em produção às 15:14:09, antecipada pelo Johnny com Δ +1 (ata F70B
  (dd)); o merge do #116 às 15:18:50;
- o tempo dentro da régua, as 13 checagens nos números travados e o conferidor com 0 recusadas nos dois bancos.

#### A ficha de origem da F70B (até 08/12/2026)

**Objetivo.** A marca por empresa onde o cliente a lê.

**Entra.** A marca por empresa (nome, sigla, cor), o título, o crédito; a cor e o contraste (`cor_acento`, derivação com
contraste garantido por construção — só se houver cor por empresa); a máscara de patrimônio (`patrimonio_digitos`, lida da
linha da empresa, nunca de parâmetro); a UI da trava de termo; a decisão filial × unidade no rótulo.
- *(Nota F70, 07/12/2026.)* O contexto já entrega `id`, `slug` e `nome`. Uma coluna nova no retorno de uma função
  `returns table` pede `drop`+`create` (o `create or replace` não muda o tipo de retorno), e a forma Zod da F70 é
  `strictObject`: uma coluna a mais derrubaria a leitura no app na janela entre a migration e o deploy. Por isso a F70B cria
  uma **função nova**, troca o app para ela e remove a antiga numa migration seguinte.

**Dependências.** F70.

### F70C — A governança na tela ✅ (09/12/2026, v1.82.0)

*(Reescrita em 09/12/2026: a ficha de origem fica no fim desta seção, como registro. Plano: `docs/PLAN-F70C.md`; ordem:
`docs/prompts/F70C-governanca-na-tela-ultracode.md`; ata: `docs/DECISOES.md`, 2026-12-09 · F70C.)*

**Objetivo.** A terceira das três em que a decisão 07/12-1 dividiu a F70: o que a F69/F69B deixaram para a tela de gestão
chega à tela, com o banco como garantia de cada regra, e **nada muda para quem opera a WAP** além do que a fase põe (o botão
"Tirar da empresa", a aba "Domínios" e o rótulo do suporte).

**Entra** (as decisões do Johnny 09/12-1 a 09/12-4; as vinte do PLAN §2):

- **O vínculo encerrado** (`0242`, decisão 09/12-1): `membros.encerrado_em timestamptz` nula, com o CHECK
  `membros_encerrado_inativo` (encerrado só inativo). Aditiva, sem update. A guarda comum `exigir_gestao_de` recusa o encerrado
  (`0243`, o corpo da `0228` byte a byte com a recusa no fim): Editar, Reativar, Desativar, encerrar sessões e trocar e-mail de quem
  foi tirado são recusados pelo banco.
- **"Tirar da empresa"** (`0245`): `tirar_da_empresa(p_empresa, p_alvo)` encerra a linha (fica, inativa, com o nome no histórico),
  tira os vínculos de filial DESTA empresa, protege o último administrador e devolve `tinha_vinculo_ativo`/`tem_outra_empresa`
  (booleanos; nunca qual). O reconvite (`vincular_conta` recriada) REABRE a mesma linha com o cargo e as filiais do convite; a
  lista (`contas_da_empresa`) e a busca (`conta_por_email`) tratam o encerrado como não-membro. Na tela: o botão ao lado de
  Desativar/Reativar, com a confirmação do PLAN (D11), e o verbo `usuario_tirado` na Auditoria.
- **Os domínios da empresa** (`0244`, decisão 09/12-2): `dominios_da_empresa` (leitura, administrador DA empresa; 42501 para o
  resto) e `acrescentar_/retirar_dominio_da_empresa` (só a plataforma; trava por empresa; duplicado 23505; forma 23514; o último
  domínio não sai, 22023; a trilha `dominio_acrescentado`/`dominio_retirado` na mesma transação). `empresa_dominios` continua
  deny-all. O convite e a troca de e-mail validam pela lista da empresa da sessão, lida do banco na action
  (`dominiosDaEmpresa(aut.empresaId)`), com o texto montado de UMA lista (`src/lib/auth/dominios-texto.ts`); o espelho
  `dominios-email.ts` passa a servir só a ajuda. A aba "Domínios" em Administração › Usuários: o administrador vê; a plataforma
  acrescenta e retira.
- **A reconciliação do login** (`0246`, decisão 09/12-3): a regra em SQL (`login_bloqueio_desejado`, interna, sem EXECUTE) e a
  releitura (`login_bloqueado_desejado`, administrador da empresa); no app, `src/lib/auth/login-desejado.ts` escreve o ban no
  Auth, relê o desejado do banco e corrige até 3 vezes; sem resposta, sem releitura ou sem convergir, registra e avisa, nunca
  supõe. É o único caminho que escreve o ban.
- **A 14ª checagem** `login_divergente_do_vinculo` (`dev_checagem_login_divergente`, só a plataforma): mediu **1 no ensaio e 0
  em produção** no "antes" → pela regra de bloqueio da ordem, fica **fora do alarme** (no diagnóstico do `/dev`, marcada "fora do
  alarme", sem amostra); a decisão de entrar no alarme é do Johnny (o topo do `RELATORIO-F70C.md`).
- **O suporte do sistema na tela** (`0247`, decisão 09/12-4): o card "Contas do suporte do sistema" no `/dev` (só leitura,
  `contas_da_plataforma`, só a plataforma) e o conjunto `ids_do_suporte_do_sistema` (para quem é membro de alguma empresa ou é a
  plataforma), que rotula "(suporte do sistema)" em todo "Quem fez" (`src/lib/autoria.ts`); a heurística "sem membership =
  suporte" saiu. A porta pública segue sem nome.

**Os números medidos** (o "antes" em `docs/f70c-evidencias/antes/`):
- os dois bancos antes: 136 funções em `public`, 83 `security definer`, md5 igual; `anon` 2; policies 62 (md5 igual); advisor
  `authenticated_security_definer_function_executable` 50; depois, nos dois bancos, 145 / 91 / 58, exatamente o esperado pelo
  desenho; `anon` 2; policies 62, md5 igual; a paridade das funções `ea858af6…`;
- a 14ª pelo SQL de contagem: ensaio 1, produção 0 (antes); depois, o mesmo número nos dois, também pela função nova;
- a mesa PGlite com a cadeia até a 0247: os 16 roteiros de rollback, 123 asserções (os 2 vermelhos são as constantes de policy
  F67/F67B que só o CI mede); o recorte de identidade e acesso do injetor, 59 mutações, 0 problema; teto 234 → 243;
- a mesa de testes: 316 arquivos e 10.335 casos no projeto `puro`, 13 e 56 no `dom`, `tsc` e lint limpos (09/12, antes da
  revisão adversarial);
- a régua de tempo escrita antes de medir (`docs/f70c-evidencias/antes/regua-de-tempo.md`); depois, dentro dela: a mediana
  dos p50 logados 455,4 → 453,2 ms (teto 523,7), 0 rotas acima do teto;
- o CI do código: 348 arquivos e 10.544 casos; 85 roteiros, 1.746 asserções; 243/243 mutações.

**Não entra.** A ajuda, a spec e o `CLAUDE.md` da raiz (F71); o piso de leitura (F72); a segunda empresa real, o cadastro público
e o primeiro administrador de uma empresa nova (F73); apagar linha de `membros`, de `profiles` ou de `empresa_dominios` (o
tirar encerra; o retirar de domínio é a única escrita que remove, e só pela plataforma); policy nova em `empresa_dominios` ou em
`plataforma_admins`; botão ou RPC para conceder a plataforma (continua migration, Anexo F69B); mudar as funções de conjunto,
`papel_na_empresa`, `e_plataforma` ou as regras de vínculo e de ban; a 14ª no alarme; o #84; os domínios da WAP (ficam como
estão).

**Entregas.** As migrations `0242`–`0247` (sem contração: nenhuma forma de retorno mudou, D17); `supabase/rollback/F70C-desfaz.sql`
(recusa com as duas contagens: vínculo encerrado e domínio fora do seed da WAP); os roteiros `tirar_e_reconvite.sql`,
`dominios_por_tela.sql`, `suporte_do_sistema.sql` e `f70c_rollback.sql`; `src/lib/auth/{login-desejado,dominios-texto}.ts`,
`src/lib/autoria.ts`, `src/lib/queries/suporte-do-sistema.ts`, as actions `tirarDaEmpresa`, `acrescentarDominio` e
`retirarDominio`; `src/components/admin/usuarios/{dominios-da-empresa,tirar-da-empresa}.tsx`,
`src/components/dev/contas-da-plataforma.tsx`; as nove mutações do injetor; a prévia `scripts/design/previa-f70c.tsx` e as fotos de
antes e depois em `docs/f70c-evidencias/`; a ata, a emenda F70C da `MATRIZ-REGRAS.md` (a partir do R-ACC-207), o ADR-002 §26, o §4
e o §10 da `ARQUITETURA.md` e o Anexo F70C do RUNBOOK.

**Pronto quando.** Para a WAP, a lista de usuários, os cargos, os textos do convite e da troca de e-mail e o login são os de antes,
conta a conta; tirar alguém deixa o nome no histórico e o reconvite o traz de volta com o cargo e as filiais do convite; só a
plataforma escreve domínio, e o administrador lê só os da própria empresa; o login de quem tem duas empresas converge em toda
ordem de duas ações; o "(suporte do sistema)" sai do conjunto em todo "Quem fez"; a 14ª mede o número do "antes", fora do alarme.

**Trava.** Os quatro roteiros SQL e as nove mutações (243); `login-desejado.test.ts` (toda ordem de duas ações, Auth falso);
`governanca-f70c.test.ts` (a lista lida na action, depois da guarda); `espelho-dominios.test.ts` (o espelho fora do convite);
`autoria.test.ts` (o literal só em `autoria.ts`); `cobertura.test.mts` (a 14ª ausente dos três lugares do alarme);
`rollback-f70c.test.ts`; `detalhe-evento.test.ts` (os verbos novos na célula Detalhe).

**Reversão.** O app PRIMEIRO (revert do PR e deploy), depois `supabase/rollback/F70C-desfaz.sql` pelo `execute_sql`, que roda ANTES
do `F70B-desfaz.sql` (RUNBOOK, Anexo F70C). Ele recusa, com as contagens, se alguém já foi tirado ou se há domínio fora do seed da
WAP: o backup dessas linhas vem antes.

**Notas.**
- **F71** (só listadas): no `CLAUDE.md` da raiz, "Login = domínios corporativos (`src/lib/auth/dominios-email.ts`)" e "Só o dev:
  trocar e-mail, apagar conta…" ficaram velhos (o login segue a lista da empresa; trocar e-mail é da plataforma); a ajuda dos
  domínios virou retrato da WAP (`dominios-email.ts` é o espelho só dela); "Tirar da empresa" e a aba "Domínios" faltam na ajuda de
  usuários (os três verbos novos já aparecem na lista de ações auditadas da ajuda, que é montada de `ACOES_ADMIN`; falta a prosa).
- **F72:** as nove funções novas não leem pelo piso: as guardas são `e_admin_na`, `e_plataforma()` e o membro ativo; a F72 confere
  que nenhuma passou a depender dele.
- **F73:** os domínios da empresa nova entram pela aba "Domínios" como plataforma (a empresa escolhida no campo Empresa); o
  primeiro administrador dela continua pelo convite da plataforma; o cadastro público é dela.

**Pronto quando — o estado.** *Entrega real* (`RELATORIO-F70C.md`, ✅ **fechada em 09/12/2026**):
- o SHA de código congelado `045aeea2`, com CI verde sobre `3f5d1987` e `5add526e`;
- as migrations `0242`–`0247` no ensaio (11:53–11:57) e em produção. Produção teve dois ciclos: o 1º (12:02–12:06) foi
  DESFEITO às 12:10 pelo `F70C-desfaz.sql`, porque o smoke reprovou num marcador do próprio instrumento (ata F70C (n)); o 2º
  foi das 12:23 às 12:27. A lista conta a conta deu divergência 0 nos dois bancos;
- o merge do #118 às 12:51:24 (`e550db6c`) e o deploy: `/api/saude` em `1.82.0` · `e550db6` às 12:52:18;
- o smoke sem a flag deu 0 falha, com os marcadores da Auditoria e da aba Domínios;
- o tempo dentro da régua (mediana dos p50 logados 455,4 → 453,2 ms);
- as 13 checagens nos números travados, a 14ª no "antes" (ensaio 1, produção 0) e fora do alarme, e o conferidor com 0
  recusadas nos dois bancos;
- a Parte B igual à de antes, só com a deriva até a `0247`.

#### A ficha de origem da F70C (até 09/12/2026)

**Objetivo.** O que a F69/F69B deixaram para a tela de gestão.

**Entra.** Os domínios e o convite (a tela de domínios e a validação do formulário pela lista da empresa da sessão; a leitura
de `empresa_dominios` pelo administrador); "Tirar da empresa" como ação de tela; a lista das contas da plataforma (só leitura,
por função nomeada); o "suporte do sistema" no histórico; a corrida do ban (ADR-002 §22).

**Dependências.** F70.

**Notas.**
- **F71:** as frases que a F70 deixa velhas, só listadas: "Todo logado ATIVO lê tudo" no `CLAUDE.md` da raiz, e o recorte
  universal na spec.
- **F72:** o recorte da tela já não depende do piso.
- **F73:** a régua de custo do contexto com dezenas de empresas.
- *(Nota F70B, 08/12/2026 — o que a cara da empresa deixa para a tela de gestão.)* A marca no topo (a sigla, o nome e a cor da
  empresa ESCOLHIDA) não muda as telas de usuários e de domínios. A tela de domínios mostra os da escolhida, e o chip dela já é o
  da escolhida; nenhuma tela da F70C precisa mexer na identidade. Se a F70C criar uma tela com cabeçalho próprio, a sigla desce
  por prop do Server Component (`escolhidaDaSessao()` em `src/lib/empresa/identidade.ts`), como na `Marca`: nenhum `'use client'`
  lê o contexto. A frase "Peça à TI da …" e o exemplo `voce@wap.ind.br` do login ficam com a WAP (08/12-4); o domínio do convite
  é desta fase.

#### A ficha de origem da F70 (até 07/12/2026)


**Objetivo.** Dar ao operador a empresa como coisa visível, com o recorte resolvido em **um** lugar.

**Entra.**

- **`src/lib/empresa/contexto.ts` — `contextoDoApp()`**, memoizada por request com `cache()`, resolvendo empresa + papel + unidades numa leitura só. **O cookie de empresa é um SELETOR, não autorização**: ele guarda qual empresa a pessoa escolheu ver, e quem decide se vale é o banco — a RPC só aceita id que esteja entre as empresas de que quem pede é membro ativo, e cai na primeira dela quando não está. Conferir o FORMATO do cookie em TS **não é** conferir o direito.
- Seletor de empresa no header, visível só para quem alcança mais de uma. `Permissoes` ganha `empresaId`; `podeLer` (criado trivial na F50) ganha corpo; **a paleta de comandos** (superfície de autorização paralela, `paleta-comandos.tsx:72-76`) passa a consumi-lo.
- `Marca` recebendo nome/sigla/cor por empresa (os pontos de injeção estão prontos desde a F61); metadata de `src/app/layout.tsx` derivado; `credito-autor.tsx` respeitando a configuração por empresa.
- **Máscara de patrimônio por empresa** (`patrimonio_prefixo`/`patrimonio_digitos`), consumida pelos validators Zod, pelo motor de import e pela RPC — com a régua lida **da linha da empresa, nunca de parâmetro** (regex vindo de parâmetro dentro de `!~` é superfície de ReDoS no Postgres), e CHECK de formato na coluna.
- **A UI da trava de termo (decisão 7).** Para empresa sem modelo próprio, o botão de gerar termo não aparece — e onde o fluxo o pressupõe (a pendência de termo), o estado é explicado em português: *"emissão de termo indisponível para esta empresa"*. A recusa do banco (F67) é a garantia; esta é a cortesia. O piloto opera assim, conscientemente.
- **Vocabulário na UI:** decidir e registrar se "filial" vira "unidade" no **rótulo** que o cliente lê. **O custo real, medido:** `src/lib/ajuda/conteudo/` tem 35 arquivos de conteúdo (5.914 linhas) mais 4 de teste (3.139), com 519 ocorrências de "filial/filiais" e 9 nomes de filial real; em `src/lib/ajuda/` inteiro são 549. A cobertura é de **424 asserções `toContain` de frase literal**, em dois níveis. Trocar o rótulo derruba centenas delas. A recomendação é **não trocar agora** e deixar a decisão para o §9 — mas ela precisa estar tomada antes de a primeira tela de cliente ir ao ar.
- **Se houver cor por empresa** (e só se houver): derivação de tema com contraste garantido por construção — matiz preservado (é a identidade), luminosidade resolvida por busca binária até a razão exigida, **medindo o hex final** e não a cor teórica, com varredura do cubo sRGB nos dois temas. E a regra que a acompanha: **marca veste a moldura; a língua funcional não se mexe** — as oito famílias de selo, o âmbar de pendências e o vermelho destrutivo são semântica, não marca. Se não houver cor por empresa, **corte esta peça inteira**.

- *(Nota F66, 24/09/2026 — **OS ÍNDICES DE LISTA**, vindos da F65 → F66 → aqui.)* A F66 mediu (PLAN-F66 §3): sob a
  policy nova, `empresa_id = any (array (select …))` na coluna líder não serve `ORDER BY … LIMIT` sem Sort (o `= any` de um
  parâmetro de `InitPlan` não garante a ordem das colunas seguintes) — o candidato é ignorado (movimentações,
  lançamentos, trilha do import) ou usado por Bitmap sem ganho (`/ativos`, auditoria). Com a empresa ESCOLHIDA como
  igualdade na consulta (o seletor desta fase), o índice liderado por `empresa_id` serve a lista sem Sort. Os candidatos:
  `(empresa_id, data desc, ordem desc)` em `movimentacoes`, `(empresa_id, updated_at desc, id)` em `ativos`,
  `(empresa_id, created_at desc, id desc)` em `lancamentos_item`, **`(empresa_id, quando desc, id desc)`** em
  `eventos_admin` (a forma da ficha, sem o `id desc`, ainda deixaria `Incremental Sort`) e `(empresa_id, created_at desc)`
  em `import_logs` — cada um medido com o `where empresa_id =` da consulta nova; o antigo só cai se nenhum consumidor sem o
  predicado (as `rel_*` por filial, as `security definer`) depender dele. E `getDiagnostico` (`queries/dev.ts`, `/dev`):
  decidir se conta pela empresa escolhida ou pela plataforma.
- *(Nota F67, 13/11/2026 — a empresa da sessão substitui a legada EXPLÍCITA do TS.)* Desde a F67 toda RPC que decide por
  cargo recebe `p_empresa`, e o TS a tira da FILIAL quando a operação tem filial (`empresaDaFilial`,
  `src/lib/escopo/empresa-da-filial.ts`) ou de **`empresaDaOperacao()`** (`src/lib/auth/empresa-legada.ts`) — a legada
  EXPLÍCITA, o ponto de injeção desta fase: aqui ela passa a devolver a empresa ESCOLHIDA (`contextoDoApp()`). Cada uso está
  contado, arquivo a arquivo, com o destino escrito, pela catraca `src/lib/auth/empresa-legada-catraca.test.ts` (o cargo de
  navegação, a gestão de contas, a mesa, o "tudo" e as linhas da Zona). A UI da trava do termo (decisão 7) tem a recusa do
  banco pronta desde a `0192`: *"A emissão de termo ainda não está disponível para esta empresa."*

- *(Nota F67B, 16/11/2026 — mais três pontos de injeção da empresa da sessão.)* As três páginas que montam o
  `RealtimeRefresh` (`/itens`, `/itens/historico`, `/relatorios/[filial]`) passam `empresaDaOperacao()` por prop: o
  `filter: 'empresa_id=eq.<id>'` do tempo real passa a ser o da empresa ESCOLHIDA (as três entradas estão na catraca, com
  este destino). A fechadura de pertencimento de `urlBackup` (`src/lib/actions/importar.ts`) ganha corpo aqui (decisão
  12 da F67B: hoje a RLS de `import_logs` e a policy de `backups-import` pela empresa do caminho já fecham o backup de
  outra empresa). O card "Arquivos de termo sem registro" da Zona destrutiva é da PLATAFORMA (um `.docx` sem linha não
  tem empresa) — não muda com o seletor.

- *(Nota F69, 01/12/2026 — o que a F69 deixou para a UI.)* (1) **Os domínios da empresa na tela de domínios e na validação
  do formulário de convite.** O Zod do convite ainda valida contra `DOMINIOS_OPERADOR` (`src/lib/auth/dominios-email.ts`), que
  desde a F69 é só o ESPELHO da lista da WAP (travado contra o seed da `0218` por `dominios-sql.test.ts`); aqui a tela e o
  formulário leem a lista da empresa da sessão (`empresa_dominios`) e o TS deixa de ser fonte. (2) **A empresa da sessão no
  convite, na lista de usuários e na de senhas:** todos os chamadores de `queries/admin.ts` passam `empresaDaOperacao()`, contado
  na catraca `empresa-legada-catraca.test.ts` — o destino é a empresa ESCOLHIDA. (3) **"Tirar da empresa" como ação de tela** (a
  membership sai; a conta e o perfil ficam; o ban do Auth só se a conta ficar sem vínculo ativo — o `definir_situacao_na_empresa`
  já devolve o par que decide). (4) **A leitura de `empresa_dominios` pelo administrador** é decidida junto com a tela: a tabela
  nasceu deny-all (sem policy, sem `guarda_empresa`), porque nenhum leitor pela API existia; uma policy nasceria com o piso
  `e_admin()` em conjunção (a doutrina da F66). (5) **A view `v_estoque_atual` agrupa por slug de filial sem `empresa_id`:**
  `listarFiliaisAdmin(empresaId)` a recorta por `.in('filial', slugs da empresa)` — dois slugs iguais em empresas diferentes a
  juntariam; a view precisa da empresa quando a segunda existir.

- *(Nota F69B, 04/12/2026 — a plataforma na tela.)* A F69B tirou a plataforma de `membros`: ela lê e escreve como dev em TODA
  empresa (`e_plataforma()`, o ramo dos conjuntos), mas **nenhuma tela a mostra** e nenhuma a deixa escolher uma empresa. (1) **Onde
  ela se vê.** As duas contas saíram de Administração › Usuários (não são membros) e nenhuma tela as lista. A F70 decide o lugar:
  a lista das contas de plataforma (só leitura, só para a própria plataforma; a tabela `plataforma_admins` é deny-all, então a leitura
  é por uma função nomeada, nunca por policy nova) e a marca "suporte do sistema" onde o nome dela aparece no histórico. Conceder
  ou tirar a plataforma segue sendo só por migration (RUNBOOK, Anexo F69B): a F70 NÃO cria botão para isso. (2) **A escolha de
  empresa pela plataforma.** Hoje `empresaDaOperacao()` devolve a legada para todos, e a plataforma só opera a WAP pela tela. Com a
  segunda empresa, `empresas_do_membro()` da plataforma são TODAS as empresas: o seletor da F70 aparece para ela mesmo sem
  vínculo nenhum, a primeira empresa dela não pode sair da "primeira das membership" (ela não tem), e o cookie continua sendo só
  seletor, nunca autorização. (3) **O Consolidado que mistura empresas.** Quem vê mais de uma empresa (a plataforma, e qualquer
  conta compartilhada) abre um "tudo" que, sem recorte de empresa, SOMA empresas; a F70 resolve o recorte da empresa escolhida
  antes de qualquer agregação. (4) **Os leitores de filiais sem `empresa_id`** (`queries/filiais.ts:35`,
  `fonte-operador.ts:86`, `recorte-filiais.ts:46`) hoje devolvem as filiais que a sessão enxerga; para a plataforma, `unidades_de_escrita()`
  e a leitura passam a ser as filiais de TODA empresa quando houver a segunda, e esses três leitores precisam do filtro por
  empresa. (5) **O `getOperador` já lê o cargo por `papel_na_empresa(empresaDaOperacao())`** (F69B): quando a F70 trocar a empresa
  da operação pela da sessão, a plataforma continua `dev` em qualquer uma.

**Não entra.** Decomposição dos componentes gigantes. Subdomínio. Reescrita da ajuda.

**Entregas.** `src/lib/empresa/contexto.ts`, `src/components/layout/{marca,seletor-empresa,permissoes,credito-autor}.tsx`, `paleta-comandos.tsx`, `src/app/layout.tsx`, `src/lib/patrimonio.ts`, `.test.tsx` do header e do seletor.

**Pronto quando.** Um membro que alcança duas empresas troca entre elas e nenhuma tela mostra dado misturado; trocar de empresa muda tudo o que a tela **mostra** e nada do que ela **autoriza**; `confinamento-viewer.test.ts` e `use-filtros-tabela.test.ts` verdes; `contraste` e `medir-acessibilidade.mjs` verdes para as cores do seed fictício.

**Trava.** As da F50, que agora encostam em código real: `CampoFiltro` não conhece `empresa`; nenhum componente deriva autorização de lista recebida por prop. Mais o cenário do **parâmetro forjado** em `isolamento_tenant.sql`: pedir o contexto com o id da empresa B devolve a empresa A — o cookie seleciona, não autoriza.

**Dependências.** F61, F66–F69.

**Risco.** É a única fase que o usuário vê inteira. Mitigação: fotos de `scripts/design/capturar.mjs` antes/depois; smoke; rollout com a WAP como única empresa antes de qualquer cliente.

**Reversão.** `git revert`.


---

### F71 — Os documentos alcançam o sistema ✅ (09/12/2026, v1.83.0)

> **Status (09/12/2026): ✅ entregue, v1.83.0 no ar.** Branch `f71-documentos-alcancam-o-sistema`, migration `0248` (a única,
> ADITIVA), aplicada e provada no ensaio e em produção; PR de código #120 (merge `5b70d18c`); a entrega real, o pós-deploy e o
> que não prova estão no [`RELATORIO-F71.md`](RELATORIO-F71.md). O plano medido da fase é o
> [`PLAN-F71.md`](PLAN-F71.md); a ordem, `prompts/F71-documentos-alcancam-o-sistema-ultracode.md`; o runbook, o Anexo F71 do
> [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md).

**Objetivo.** Fazer a hierarquia documental do `CLAUDE.md` parar de apontar para o lugar errado, e decidir o que cada empresa lê:
os documentos vivos dizem o sistema de hoje (a camada de empresa), o histórico fica marcado como histórico, e a tela Versões passa
a respeitar a empresa de quem lê.

**Por que ela é uma fase e não um rodapé.** O `CLAUDE.md` manda resolver contradição **pela spec**. A `docs/ESPECIFICACAO.md` descrevia
um sistema de uma empresa só; a partir da F62 todo executor que a abrisse encontraria a autoridade nº 1 contradizendo o que ele
acabou de construir. O cabeçalho de escopo da F59 era um paliativo com prazo — esta fase o resolve. E, depois da revogação do piso,
"qualquer perfil ativo lê as versões" passaria a significar qualquer usuário de qualquer empresa lendo o histórico das outras.

**Entra (o escopo real, medido no `PLAN-F71.md`).**

- **A spec com a camada de empresa** (decisão 5 do plano): `docs/ESPECIFICACAO.md` vira "v2.0 · 09/12/2026", com o bloco "Como ler"
  (o texto corrido descreve o sistema de hoje; todo trecho de origem vem num bloco `> **Histórico`, com data) e a camada de empresa
  como parte da spec, com o vocabulário final: empresa (nome, sigla, cor na moldura, régua do patrimônio, emissão de termo), filial
  dentro da empresa ("filial" para todas, 08/12-2), o vínculo por empresa (ativo, desativado, tirado), os cargos por empresa
  (`admin ⊃ operador ⊃ consulta`, o operador pelas filiais vinculadas), a plataforma (o suporte do sistema), a empresa da sessão, os
  domínios de login por empresa, a porta pública por empresa, a identidade do ativo, o Storage e o termo por empresa, o Consolidado
  sem mistura e as versões por empresa. O que ainda não existe fica dito: a segunda empresa real, criar empresa só por migration,
  as telas sem sessão com a marca da WAP até a F73, a retenção.
- **A `PLANEJAMENTO.md` e a `ARQUITETURA.md`** (decisões 6 e 7): a `PLANEJAMENTO.md` vale pelo que está viva nela (a stack, o que fica
  de fora, os custos, a definição de pronto) e marca o resto como histórico; a `ARQUITETURA.md` ganha o §2 corrigido, o §4.5 da porta
  pública reescrito e as duas linhas novas do §10 ("quero mudar quem vê as versões" e "quero escrever na ajuda sobre a empresa").
- **O `CLAUDE.md` da raiz enxuto, com ponteiros, e a trava do mapa** (decisão 09/12-7; decisão 10): o "Modelo de acesso" reduzido ao
  que precisa estar em toda sessão, com o detalhe apontado para o `ADR-002` e a `ARQUITETURA.md` §4; a linha 1 descreve o produto
  como ele é (a WAP como primeira empresa e única em produção até a F73); o mapa e os aninhados batem com o disco, e o teto de bytes
  é uma constante da trava `scripts/docs/claude-md-mapa.test.ts`.
- **O `docs/README.md` reclassificado** (decisão 8): vivos, decisões de arquitetura, planos, registros datados, catálogo,
  exploração, histórico (agora um índice, uma linha por fase). Os documentos de exploração do multiempresa
  ficam marcados como superados por este plano (os do catálogo também); os dois do SharePoint ficam em "Exploração" pelo que se mediu deles.
- **O índice gerado da ata** (decisão 9): `docs/DECISOES-INDICE.md`, gerado por `scripts/docs/indice-decisoes.mjs`, nunca à mão; a ata
  continua append-only e as citações dela no código não mudam.
- **As versões por empresa — a única migration** (decisão 09/12-5): a `0248` (`versoes_visiveis_desde(p_empresa uuid) returns date`,
  `security definer`, guarda `papel_na_empresa(p_empresa) is null` → `42501`; a empresa de origem recebe NULL, as outras o dia da
  criação). No app: `src/lib/versoes/visiveis.ts` (o filtro puro), `src/lib/queries/versoes.ts` (a leitura, que falha fechada) e
  `src/app/(app)/versoes/page.tsx` (a plataforma vê tudo; lista vazia vira estado vazio). As entradas do registry acima da `1.82.0`
  seguem a linguagem neutra (sem sigla de empresa nem nome de filial ou de cliente), travada em `src/lib/versoes/registry.test.ts`.
- **A ajuda sem o nome da empresa, "Tirar da empresa" e a aba Domínios** (decisão 09/12-6): a ajuda fala "da empresa" onde dizia a
  sigla, manda os domínios de login para "a aba Domínios de Administração › Usuários", e ganha a prosa de "Tirar da empresa" e da
  aba "Domínios". O espelho de domínios do app (o arquivo do `DOMINIOS_OPERADOR`) sai do repositório e o `PERMANENTES` de `sem-sigla.test.ts`
  vai de 3 a 2.
- **As duas travas de documento:** `scripts/docs/docs-vivos.test.ts` (nenhum documento vivo descreve o sistema com uma frase revogada;
  a citação histórica é uma exceção contada por arquivo e frase) e `scripts/docs/claude-md-mapa.test.ts` (aninhados = disco, topos de
  `src/lib`, `src/components` e `src/app` no mapa, teto de bytes), mais o teste que regera o índice da ata.
- **A `MATRIZ-REGRAS.md`** com a emenda F71 e o **`RUNBOOK-BANCO.md`** com o Anexo F71 (a ordem de apply, o rollback e a posição dele
  na cadeia: o `F71-desfaz.sql` roda imediatamente antes de cada `F70C-desfaz.sql` nos 16 roteiros `f62` … `f70c`).
- **O injetor e os catálogos:** duas mutações (`f71-versoes-sem-guarda`, `f71-origem-recebe-a-data`), teto 243 → 245; os catálogos
  `catalogo_secdef` (92 definers), `definer_sem_tenant` (`k_escopo_ok`) e `integridade_tenant` (L4).

**As decisões do Johnny desta fase** (ata: `docs/DECISOES.md`, escrita no fecho):

- **09/12-5 — as versões por empresa.** A plataforma vê tudo; a empresa de origem vê tudo; uma empresa posterior vê a partir do dia
  em que foi criada, inclusive; lista vazia → estado vazio. **Troca a recomendação original desta ficha** ("(a) `/versoes` vira
  página do provedor, só `e_plataforma()`"), que ficou superada: o cliente lê o que mudou desde que começou a usar o sistema.
- **09/12-6 — a ajuda sem o nome da empresa;** "Tirar da empresa" e a aba "Domínios" na ajuda; o espelho sai.
- **09/12-7 — o `CLAUDE.md` da raiz enxuto, com ponteiros, sem crescer.**

**As divergências medidas** (`PLAN-F71.md` §0 e §1):

- **O §2 e o §4 da `ARQUITETURA.md`.** A ficha original mandava corrigir os dois ("nível único, sem papéis" e "policies de leitura sem
  filtro" como resquício de julho). A medição achou o **§4 já reescrito** (22/09, com a nota na L51) e o **§2 não**: ele tinha 4
  frases erradas, e o §4.5 (L226–242) e a L304 ainda descreviam o visualizador de antes da F68. Esta fase corrige o que sobrou
  (desvio c).
- **A função nova.** A guarda proposta (`empresas_do_membro()`) foi trocada por `papel_na_empresa(p_empresa)`: a asserção 4 de
  `definer_sem_tenant.sql` só aceita as cinco primitivas por empresa, e afrouxá-la é proibido (desvio f).
- **A contagem de filiais:** a WAP tem **6** filiais, não 5 (medição de 09/12/2026, nos dois bancos); o número sai do `CLAUDE.md`
  (desvio a). O registry tem 124 entradas, não 125 (b); `src/lib` tem 26 diretórios de topo (h); a ajuda não dizia o rótulo que a
  ordem citava (d), e a aba Domínios é a terceira de Administração › Usuários (e).

- *(Nota F67, 13/11/2026 — as frases do `CLAUDE.md` da RAIZ que o cargo por empresa deixou desatualizadas; a F67 NÃO o
  editou, por ordem.)* No "Modelo de acesso": (1) "quatro cargos em hierarquia estrita" — a hierarquia é POR EMPRESA desde
  a F67 (`papel_na_empresa(p)`); (2) "dev/admin escrevem em todas as filiais" — em todas as filiais DA EMPRESA
  (`pode_escrever_unidade` testa a empresa da filial antes do cargo); (3) "`e_admin()` = admin OU dev; `e_dev()` = só dev;
  `pode_escrever()` = escreve algo no acervo" — `e_dev()` não existe mais; `e_admin()`/`pode_escrever()` são o PISO (o cargo
  mais forte), só pareado numa policy; as formas que decidem são `e_admin_na`/`e_dev_na`/`pode_escrever_na`; (4) "Só o dev:
  trocar e-mail, apagar conta, encerrar sessões" — o dev DAQUELA empresa (ou a plataforma), e a conta que é de outra
  empresa também, só a plataforma; (5) "a mesa de conflitos entre filiais" — entre filiais DA MESMA empresa (o conflito
  entre empresas é impossível desde a `0191`). Na regra 2: "a linha cujo par já existe em OUTRA filial … cadastro manual e
  edição de ficha seguem recusando par de qualquer filial" — de qualquer filial DA EMPRESA do cadastro (a identidade do ativo
  é por empresa). A ARQUITETURA §4 e o ADR-002 já estão em dia (§17).

- *(Nota F67B, 16/11/2026 — o que os documentos ainda não dizem sobre o Storage.)* `docs/ESPECIFICACAO.md` e o
  `ARQUITETURA.md` §4 descrevem os dois buckets por CARGO; desde a F67B o `.docx` é da LINHA de `termos_gerados` e o
  backup é da EMPRESA DO CAMINHO (R-ACC-131/132, ADR-002 §18). A ajuda do operador não fala de backup nem de Storage, e a
  frase nova de recusa (*"Este arquivo é de outra empresa ou não existe mais."*) só aparece com uma segunda empresa —
  decidir se a ajuda a explica quando ela existir. O `CLAUDE.md` da raiz não foi editado (por ordem): a linha "Zona
  destrutiva … ferramentas NOMEADAS" ganhou uma ferramenta (a limpeza de `.docx` sem registro), que o mapa da raiz não
  cita.

- *(Nota F69, 01/12/2026 — as frases do `CLAUDE.md` da RAIZ que a F69 deixou velhas; SÓ listadas, o arquivo NÃO foi editado
  aqui.)* No "Modelo de acesso": (1) "**Login** = domínios corporativos (`src/lib/auth/dominios-email.ts`)" — os domínios são
  por empresa, na tabela `empresa_dominios`; o TS é o espelho da WAP até a F70; (2) o convite agora **cria o vínculo** na empresa
  do convite (`vincular_conta`), e o gatilho `handle_new_user` cria só o perfil (depois da contração `0223`); quem se cadastra
  por fora do convite nasce sem vínculo e não lê nada; (3) "desativado/arquivado não lê nem escreve — vale no request seguinte"
  continua verdade (a membership fecha o acesso), mas o **bloqueio de login do Auth só entra quando a conta fica sem vínculo ativo
  em empresa nenhuma** — desativar numa empresa não tranca a pessoa fora da outra; (4) "Só o dev: trocar e-mail, …" — a troca de
  e-mail de conta que também é de outra empresa é só da plataforma, e o domínio novo tem de ser aceito pela empresa; (5) o
  link de acesso de conta compartilhada só a plataforma gera; (6) "Todo logado ATIVO lê tudo" vale para o acervo; a leitura de
  PERFIS é por colega (`perfis_de_colegas()`). Mais as do visualizador da F68/F68B, se ainda houver (ver as notas daquelas fases).

- *(Nota F69B, 04/12/2026 — as frases do `CLAUDE.md` da RAIZ que a F69B deixou velhas; SÓ listadas, o arquivo NÃO foi editado
  aqui.)* No "Modelo de acesso": (1) "**quatro cargos em hierarquia estrita `dev ⊃ admin ⊃ operador ⊃ consulta`**" — o cargo
  POR EMPRESA (o que `membros` guarda e o que a tela oferece) são três, `admin ⊃ operador ⊃ consulta`; `dev` é o cargo de
  NAVEGAÇÃO da plataforma, que não está em `membros` (o CHECK `membros_sem_cargo_dev` o proíbe) e não se concede por tela, convite
  nem RPC; (2) "**Só o dev:** trocar e-mail, apagar conta, encerrar sessões, conceder/revogar o cargo dev" — conceder ou revogar
  o cargo dev não existe mais como ação de ninguém: a plataforma se concede e se tira só por migration; e a regra "ninguém age
  sobre o próprio acesso, nem o dev" ganhou o par "ninguém gere a conta da plataforma por empresa, nem a própria plataforma"; (3)
  "**`e_dev()`** = só dev" — `e_dev()` não existe desde a F67; o que decide é `e_dev_na(p_empresa)` (dev da empresa OU
  `e_plataforma()`), e depois da `0230` só a plataforma passa; (4) "**dev/admin escrevem em todas as filiais**" — o ADMIN escreve
  em todas as filiais da SUA empresa; quem escreve em todas as empresas é a plataforma; (5) "**Todo logado ATIVO lê tudo**" — a
  plataforma lê tudo de toda empresa pelo ramo `e_plataforma()` dos conjuntos, sem membership; os demais leem a sua empresa; (6)
  se algum texto de documento citar a trava do último administrador contando o dev (12/11-3), ela agora conta só o `admin` ATIVO
  da empresa; a plataforma não conta (01/12-5). O nome da plataforma é legível por todo membro ativo (01/12-6), uma
  exceção à leitura de perfis por colega.
- *(Nota F70B, 08/12/2026 — o que a cara da empresa deixa para os documentos; SÓ listado, o `CLAUDE.md` da RAIZ NÃO foi editado
  aqui.)* (1) **"Filial" fica** (08/12-2): a spec e a ajuda mantêm o vocabulário para todas as empresas; "unidade" volta à mesa
  aqui, com a spec, só se houver pedido de cliente (custo medido: 578 ocorrências e 426 asserções na ajuda). (2) **A cara da empresa
  entra na spec:** sigla, nome, cor, régua do patrimônio e emissão de termo vêm da LINHA da empresa; a cor só veste a moldura; o
  nome do sistema e o crédito são do produto. (3) **Nas convenções da raiz,** "Patrimônio no formato canônico (`WAP0004491`)" passa a
  depender da régua da empresa (`patrimonio_digitos`; o exemplo da WAP é de 7 dígitos), e a sigla da empresa é o prefixo de exemplo.
  (4) **O contexto da sessão** passa a se chamar `contexto_com_marca` nos documentos que citam `contexto_da_sessao` (a F70), depois
  da contração `0241`. (5) **A nota de escopo da emenda F70** da `MATRIZ-REGRAS.md` ("a cara da empresa: F70B") é histórica.

**Não entra.** Reescrever as ~5.900 linhas de conteúdo de `src/lib/ajuda/conteudo/` (só o que o censo apontou: a sigla como nome da
empresa, a lista de domínios e a prosa nova); trocar "filial" por "unidade"; tirar `WAP0001234` ou os nomes de filial dos exemplos da
ajuda; reescrever documento datado ou entrada antiga do registry; o piso (F72); o piloto, a segunda empresa real, a marca das telas
sem sessão, o cadastro público, a retenção e a restauração por tenant (F73).

**Entregas.** `docs/ESPECIFICACAO.md`, `docs/PLANEJAMENTO.md`, `docs/ARQUITETURA.md`, `docs/README.md`, `docs/DECISOES.md`,
`docs/DECISOES-INDICE.md` (gerado), `docs/MATRIZ-REGRAS.md`, `docs/RUNBOOK-BANCO.md`, este plano, `CLAUDE.md` da raiz e os aninhados que
o contrato mudou; `supabase/migrations/0248_versoes_por_empresa.sql` e `supabase/rollback/F71-desfaz.sql`;
`src/lib/versoes/visiveis.ts`, `src/lib/queries/versoes.ts`, `src/app/(app)/versoes/page.tsx`, `src/lib/versoes/registry.ts`; a ajuda
(`src/lib/ajuda/conteudo/`); as travas `scripts/docs/docs-vivos.test.ts`, `scripts/docs/claude-md-mapa.test.ts` e
`scripts/docs/indice-decisoes.test.ts`.

**Pronto quando.** Nenhum documento vivo descreve o sistema de hoje com uma frase revogada; a tela Versões respeita a empresa de quem
lê (a plataforma e a origem veem tudo; uma empresa nova vê desde o dia em que foi criada; lista vazia é estado vazio), conferida em
produção com a conta do smoke da WAP vendo uma entrada de julho de 2026; o `CLAUDE.md` e o mapa batem com o disco, com trava; a ata
das decisões 09/12-5 a 09/12-7 está escrita.

**Trava.** `docs-vivos.test.ts` (as frases revogadas, com a citação histórica contada por arquivo e frase); `claude-md-mapa.test.ts`;
o teste do índice gerado da ata; `registry.test.ts` (a linguagem neutra); `rollback-f71.test.ts` e `f71_rollback.sql` (o rollback
completo e encadeado); o injetor com as duas mutações F71.

**Dependências.** F70C.

**Risco.** A função nova é aditiva e o app novo falha fechado se ela faltar: o apply vem antes do deploy (Anexo F71 do RUNBOOK). No
resto, o risco é de documento: uma frase revogada escapar da trava (a normalização cobre caixa, acento e quebra de linha) ou uma
citação histórica virar descrição de hoje (a exceção é contada, com motivo, e o diff do teste a mostra).

**Reversão.** Os documentos, por `git revert`. A migration: o revert do PR de código e o deploy primeiro, depois
`supabase/rollback/F71-desfaz.sql` (um `drop function if exists`, só catálogo), na posição da cadeia descrita no Anexo F71 do
`RUNBOOK-BANCO.md`.

---

### F72 — A revogação do piso de leitura ✅ (10/12/2026, v1.84.0)

> **Status (10/12/2026): ✅ entregue, v1.84.0 no ar.** Branch `f72-revogacao-do-piso-de-leitura`, migrations `0249`–`0253`
> (ADITIVAS, só `alter policy`), aplicadas lote a lote e provadas no ensaio e em produção, com o conta a conta real limpo a
> cada lote; PR de código #122 (merge `5278dc68`); a entrega real, o pós-deploy e o que não prova estão no
> [`RELATORIO-F72.md`](RELATORIO-F72.md). O plano medido da fase é o [`PLAN-F72.md`](PLAN-F72.md); a ordem,
> `prompts/F72-revogacao-do-piso-de-leitura-ultracode.md`; o runbook, o Anexo F72 do [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md).

> **Ficha reescrita em 10/12/2026**, no dia da fase, com o que a medição trouxe. O texto de antes — 16 policies, `0171`–`0174`, o
> check à parte, a janela "combinada" — é o que o `PLAN-F72.md` §1 remediu; o que ficou abaixo é o escopo real. A ficha de antes, inteira e
> com as notas datadas F66, F69, F69B e F71 que ela carregava, está na tag `v1.83.0` (`de0602d7`). **Marcas:** ✅ feito
> na branch `f72-revogacao-do-piso-de-leitura` · ⏳ é do fechamento (apply, CI do SHA, deploy) e o `RELATORIO-F72.md` o preenche.

**Objetivo.** Remover o piso `(select public.papel_atual()) is not null` das **19 policies de SELECT** que o carregam, deixando só o recorte de tenant `empresa_id = any (array (select public.empresas_do_membro()))` — uma por tabela, mesmo nome, mesmo `to authenticated`, `alter policy` literal.

**Os números, de 16 a 19 (a lista sai do catálogo, nunca de memória).** A ficha original dizia 16 (15 em `public` + 1 em `storage.objects`): a `0070` aplicou o piso a 13 + 1, e duas migrations posteriores (`0112`, `0114`) já nasceram com ele; a F56 acrescentou as quatro do vocabulário do import; a F66 contou 20 com `profiles` (que sai da conta na F69, ao trocar para a leitura por colega); e a medição de 10/12/2026 nos dois bancos fechou **19**, igual à lista congelada do catálogo (`k_leitura_recorte`, antes `k_piso_papel`). **O Storage já estava sem o piso desde a F67B** (a `0198`: `pode_ler_arquivo_termo` decide por `papel_na_empresa(t.empresa_id)`; nenhuma das 8 policies de `storage.objects` cita `papel_atual`): a "1 em `storage.objects`" da ficha original não existe mais.

**Por que ela é pequena.** O predicado novo está no ar, medido e provado desde a F66. Esta fase **apaga o termo redundante** da conjunção — não introduz nada. A prova de que apagar não muda uma linha é estrutural (PLAN-F72 §3, MATRIZ R-ACC-224): `papel_atual()` e `empresas_do_membro()` aplicam o MESMO filtro (membership ativa, perfil vivo, `auth.uid()`), e a plataforma entra pelo mesmo ramo nas duas; logo, recorte verdadeiro ⇒ piso não nulo.

**Entra.**

- ✅ **Cinco migrations ADITIVAS, em lotes por família (`0249`–`0253`)**, não as `0171`–`0174` da ficha antiga: vocabulário do import (4 tabelas), vocabulário do cadastro (4), registros e vínculos (3), cadastros do acervo (4) e movimento do acervo (4, o mais quente, por último). Cada uma com `set lock_timeout = '2s'`, a verificação pós-apply e o `ROLLBACK` no rodapé; `npm run db:lock` em cada commit. ✅ O apply, lote a lote, no ensaio (12:13–12:18) e em produção (12:21–12:26) de 10/12 (RUNBOOK, Anexo F72; `RELATORIO-F72.md` §7).
- ✅ **O catálogo invertido** (`catalogo_policies.sql`): a 6a reprova qualquer policy de `public` ou de `storage` que cite `papel_atual`; a 6a-quater exige das 19 o `qual` IGUAL ao recorte; a 16a reconhece a classe da leitura pelo próprio recorte, **só para SELECT**. A linha de base nova é essa (R-ACC-225).
- ✅ **A trava de predicado literal `true`** — o teste de mesa `using-true-f72.test.ts` lê as migrations com o lexer do classificador (que descarta comentário e corpo de função não executado) e reprova qualquer `create`/`alter policy` EXECUTADO com `using (true)` ou `with check (true)` acima da `0070`. O "cuidado obrigatório" da ficha antiga — as treze linhas em comentário da `0070:122-135` — é exatamente o falso positivo que o teste prova evitar (R-ACC-227).
- ✅ **`force row level security` segue proibido** (R-ACC-228): o dono (`postgres`, BYPASSRLS) e o `service_role` ficam fora da RLS por desenho (R-ACC-29), e a premissa é travada pelo cenário 9o de `isolamento_tenant.sql`.
- ✅ **O passo "Isolamento entre empresas" no job `banco-sem-docker`** (decisão 10/12-3), não um check à parte do PR: `bash scripts/db/rodar-roteiros.sh supabase/tests/isolamento_tenant.sql`, imediatamente antes do passo cheio, sem `if:`, sem `continue-on-error`, sem `|| true`; `ci-passos.test.ts` (describe 10) cobra tudo (R-ACC-226).
- ✅ **O conta a conta da fase** (`scripts/perf/conta-a-conta.mjs`, o bloco `f72-antes`/`f72-depois`): o MESMO bloco antes (emulado) e depois (real) de cada lote, nos dois bancos, com a sabotagem uma vez no ensaio; 0 divergência na mesa em todas as seis paradas da cadeia (`0248` … `0253`). ✅ Nos dois bancos vivos: 0 divergência antes do 1º lote (emulado) e depois de cada um dos cinco (real), no ensaio (5 contas) e em produção (14 contas); a sabotagem acusou 3 (`RELATORIO-F72.md` §6).
- ✅ **O rollback, UM arquivo** (`supabase/rollback/F72-desfaz.sql`, idempotente, de qualquer estado intermediário), o PRIMEIRO da cadeia, antes do `F71-desfaz.sql`; ensaiado por `tests/f72_rollback.sql` (R-ACC-229).
- ✅ **A janela, com o que ninguém costuma escrever** (`PLAN-F72.md` §5): o `alter policy` só dá o lock; o conjunto de linhas que cada sessão lê é o mesmo antes, durante e depois. Os três cenários de sessão viva — o assistente de movimentação (escreve por `criar_movimentacao_com_itens`, `security invoker`), o visualizador (`relatorio_publico_dados`, que não passa por policy de `authenticated`) e o Realtime (a checagem é por assinante e por evento, com a sessão dele) — foram medidos no código e no catálogo; no pior caso um instante de espera pelo lock, ≤ 2 s por tabela, e nenhuma perda. A ordem SQL-antes-de-deploy do RUNBOOK-BANCO.md segue valendo, e o app não depende da fase.
- ✅ **Os documentos** (Frente E): a emenda F72 da MATRIZ (R-ACC-223 a R-ACC-229), `ARQUITETURA.md` §4, os `CLAUDE.md` de `src/lib/auth` e `supabase`, o Anexo F72 do RUNBOOK, as frases revogadas de `docs-vivos.test.ts` e a ata.

**Não entra.** Os 24 pisos de CARGO (`e_admin()` e `pode_escrever()` dentro das policies de escrita e de `/admin`) — só o censo e a ficha da F72B, abaixo; a F73; qualquer função criada, recriada ou apagada; qualquer policy fora das 19 (as de escrita, `profiles`, `_bkp_relatorios_gerados_f6a`, as 8 do Storage); a porta pública; o código do app (só o registro de versões e os testes).

**Entregas.** Migrations `0249`–`0253`, `supabase/rollback/F72-desfaz.sql` e `tests/f72_rollback.sql`, `supabase/tests/catalogo_policies.sql`, `src/lib/validators/using-true-f72.test.ts` e `rollback-f72.test.ts`, o passo do `ci.yml`, o bloco `f72` do `conta-a-conta.mjs`, `docs/MATRIZ-REGRAS.md`, `docs/RUNBOOK-BANCO.md` (Anexo F72), `docs/PLAN-F72.md`, `docs/f72-evidencias/`, [`RELATORIO-F72.md`](RELATORIO-F72.md) e a versão `1.84.0`.

**Pronto quando.** Nenhuma policy de `public` ou de `storage` cita `papel_atual`, conferido pelo catálogo e não por grep, e as 19 são exatamente o recorte; `isolamento_tenant.sql` verde como passo próprio do CI; o conta a conta com 0 divergência nos dois bancos, antes e depois de cada lote; o conferidor com 0 recusadas; as 13 checagens iguais; smoke verde. ✅ Medido em 10/12: tudo isso nos dois bancos, e o tempo por rota dentro da régua antes e depois do deploy (`RELATORIO-F72.md`).

**Trava.** A asserção invertida (6a e 6a-quater) + o passo "Isolamento entre empresas" (decisão 10/12-3) + a trava de predicado literal `true` + `docs-vivos.test.ts` com as frases da fase em `REVOGADAS`.

**Dependências.** Todas (F66 e a F67B em especial; a F71 para a trava de documento).

**Risco.** Se o predicado estiver errado, **todo mundo deixa de ver tudo** — falha barulhenta e imediata. Em vez de uma migration única, cinco lotes de 3 a 4 tabelas com `lock_timeout` de 2 s, cada um num repouso válido, com o conta a conta antes e depois de cada um: o desvio aparece no primeiro lote, que é o menos quente. Ensaiado no job `banco-sem-docker` (Postgres real, migrations do zero, duas empresas fictícias) e no projeto de ensaio.

**Reversão.** `F72-desfaz.sql`: `alter policy` recolocando o piso, em segundos, idempotente, de qualquer estado intermediário; o app não depende da fase, então o rollback não tem o app primeiro (RUNBOOK, Anexo F72).

---

### F72B — Os pisos de cargo ✅ (10/12/2026, v1.85.0)

> **Status (10/12/2026): ✅ entregue, v1.85.0 no ar.** Branch `f72b-pisos-de-cargo`, migrations `0254`–`0257` (quatro lotes ADITIVOS
> de `alter policy`), aplicadas lote a lote e provadas no ensaio e em produção, com o conta a conta real limpo a cada lote, e a contração
> `0258` em produção por último, depois do merge, do deploy, da prova estática e da janela de 30 minutos; o rollback
> `supabase/rollback/F72B-desfaz.sql` e o roteiro novo `supabase/tests/cargo_por_conjunto.sql`; PR de código #124 (merge `2f5442b2`). A
> entrega real, o pós-deploy e o que não prova estão no [`RELATORIO-F72B.md`](RELATORIO-F72B.md). O plano medido da fase é o
> [`PLAN-F72B.md`](PLAN-F72B.md); a ordem, `prompts/F72B-pisos-de-cargo-ultracode.md`; o runbook, o Anexo F72B do
> [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md).

> **Ficha reescrita em 10/12/2026**, no dia da fase. A de antes era uma proposta — só o censo e cinco perguntas ao Johnny, sem ordem; as
> decisões dele (10/12-4, 10/12-5 e 10/12-6, sobre a herdada 10/12-2) a transformaram em fase: os pisos saem **e** as três funções que
> só serviam a eles são apagadas. O texto de antes está na tag `v1.84.0`.

**Objetivo.** Tirar das **24 policies** que ainda o carregavam o piso de CARGO — `(select public.e_admin())` ou `(select public.pode_escrever())` em AND com o conjunto da empresa —, deixando cada uma decidir **só pelo conjunto do cargo** (`empresas_de_admin()` nas 20 de admin, `empresas_de_escrita()` nas 4 de escrita), e apagar `e_admin()`, `pode_escrever()` e `papel_atual()`, as três funções de cargo **sem empresa**. Depois da fase o cargo no banco existe **só por empresa**.

**Os números.** As 24 saem do catálogo (`A-censo/as-24.md`), nunca de memória: **2 SELECT** (`eventos_admin / admin le auditoria`, `import_logs / leitura operador`), **10 INSERT**, **7 UPDATE** e **5 DELETE**; **20** pelo cargo de admin e **4** pelo de escrita (`anotacoes / operador anota`, `colaboradores / escrita cria colaborador`, `itens / escrita cria item`, `relatorios_gerados / operador gera`); em `pendencias_item / admin reabre` ficam o conjunto, o par `unidades_de_escrita()` e o `status`. As outras 38 das 62 policies (54 de `public` e 8 de `storage`) ficam byte a byte. Depois da `0258`: funções de `public` **146 → 143**, `security definer` **92 → 89**, o gate `db:types:diff` **133 → 130** funções (o `database.ts` sem as três) e a entrada `papel_atual` fora de `src/lib/supabase/rpc.ts`.

**Por que ela é pequena, e por que a contração vai por último.** A prova é a mesma da F72, para a escrita (PLAN-F72B §3): `empresa_id ∈ empresas_de_admin()` ⇒ `e_admin()` e `empresa_id ∈ empresas_de_escrita()` ⇒ `pode_escrever()`, com os dois lados nunca nulos — logo o piso é redundante. O ponto de atenção do censo (`papel_atual()` não é por empresa: o cargo mais forte pode vir de outra) só tornava o piso FRACO, nunca mais forte que o conjunto; tirá-lo não abre nada. Os quatro lotes só trocam o texto da policy; a contração, que apaga função, espera o app no ar, a prova estática e a janela do `pg_stat_statements`.

**Entra.**

- ✅ **Quatro migrations ADITIVAS, em lotes por família (`0254`–`0257`)**: vocabulário I (`unidades_apelidos`, `tipos_item`, `motivos`; 7 policies), vocabulário II (`kits_modelos`, `filiais`; 6), registros e vínculos (`relatorios_gerados`, `import_logs`, `eventos_admin`; 4) e cadastros e movimento (`colaboradores`, `itens`, `anotacoes`, `pendencias_item`; 7). Só `alter policy`, `set lock_timeout = '2s'`, sem `begin`/`commit`; nome, comando e papéis (`to authenticated`) não mudam; `npm run db:lock` em cada commit. O repouso entre lotes é estado válido (uma policy com o piso e outra sem dão a mesma decisão). ✅ Aplicadas lote a lote no ensaio e depois em produção (17:04–17:10 de 10/12, cada uma na primeira tentativa, sem `55P03`), com o conta a conta emulado antes e real depois de cada lote.
- ✅ **A contração (`0258_contracao_cargo_sem_empresa`)**: `drop function public.e_admin()`, `public.pode_escrever()` e `public.papel_atual()`, nessa ordem, sem `if exists` e sem `cascade` (se alguma policy ou função ainda dependesse delas, o `drop` falharia alto), `lock_timeout` de 2 s e `notify pgrst`. Roda no CI e no ensaio na ordem da cadeia. ✅ Em produção foi **por último** (10/12, 18:26): depois do merge (#124, `2f5442b2`), do deploy, da prova estática no SHA do merge (nenhum chamador das três no app, nos scripts e no banco — só comentário histórico) e da janela do `pg_stat_statements` (T0 17:54, depois do deploy; T1 18:24; Δ = 0 chamadas das três em `authenticated`, `service_role` e `anon`; `dealloc` e `stats_reset` iguais — numa janela sem uso real, o gateway sem pedido de 17:56 a 18:27, então quem sustentou a decisão foi a prova estática; ata (am)), com a releitura imediatamente antes do apply; depois do drop, 0 pedidos às três e 0 erros no gateway até 18:38.
- ✅ **O catálogo invertido** (`catalogo_policies.sql`): a **6a** reprova qualquer policy de `public` ou de `storage` que cite `papel_atual()`, `e_admin()`, `pode_escrever()` ou `e_dev()`; a **6a-quinquies** exige cada uma das 24 na forma EXATA do conjunto (lista nominal `k_cargo_por_conjunto`); a **6b** impede as 3 tabelas de leitura por cargo de afrouxar para o piso ou para `empresas_do_membro()`; a **16a/16b** classificam as 24 pela mesma lista nominal. `catalogo_secdef.sql` (1c: as quatro funções do cargo sem empresa — `papel_atual`, `e_admin`, `pode_escrever`, `e_dev` — **não existem**; 1d: 89 `security definer`) e a L4 de `integridade_tenant.sql` acompanham.
- ✅ **A trava de mesa** `src/lib/validators/cargo-sem-empresa-f72b.test.ts`: migration de número acima da `0258` que EXECUTA `create`/`rename` de uma das quatro reprova; o mesmo texto em comentário não. O limite declarado: `execute` dinâmico não é visto — a rede é o catálogo de funções, no CI.
- ✅ **O roteiro de COMPORTAMENTO** `supabase/tests/cargo_por_conjunto.sql` (as asserções M0–M8): admin, operador, consulta, desativado, tirado, arquivado, admin de outra empresa e a plataforma × as 24, com a ESCRITA de verdade sob as claims (aceita, ou recusada com 42501) em vez de perguntar a uma função.
- ✅ **O conta a conta da fase** (`scripts/perf/conta-a-conta.mjs`, fases `f72b-antes` e `f72b-depois`): cada conta × as 24 × as **31 expressões** × cada valor de chave, com três valores no mesmo bloco — a policy VIVA, o texto COM o piso e o texto SEM ele —, divergência **0**, com a sabotagem uma vez no ensaio. ✅ Nos dois bancos vivos: emulado antes do 1º lote, real depois de cada um, divergência 0 em todos (em produção, 14 contas reais + a sessão sem conta, 1.710 avaliações por lote); divergência real → `F72B-desfaz.sql` na hora. Depois da `0258` a prova é catálogo, smoke, conferidor e checagens (o texto com piso chamaria a função que já não existe).
- ✅ **O rollback, UM arquivo** (`supabase/rollback/F72B-desfaz.sql`, idempotente, só catálogo): recria as três (corpo, comentário e EXECUTE da última definição antes da `0254` — a `0225` para `papel_atual`, a `0072` para `e_admin` e `pode_escrever`), faz o `notify pgrst` e devolve o piso às 24 na ordem INVERSA dos lotes (`0257` → `0254`), cada lote com `lock_timeout` de 2 s. É o PRIMEIRO rollback de todo roteiro de rollback, IMEDIATAMENTE antes do `F72-desfaz.sql`; os roteiros `f68b`, `f69` e `f70` reaplicam `0254`–`0258` depois da `0253`. Ensaiado por `supabase/tests/f72b_rollback.sql` (volta de três pontos: o final, o do meio — dois lotes e sem a `0258` — e o do antes, idempotente) e travado em disco por `rollback-f72b.test.ts`.
- ✅ **O injetor de mutações** ganha quatro mutações F72B (`f72b-e-admin-volta`, `f72b-admin-com-escrita`, `f72b-admin-com-membro`, `f72b-reabre-sem-par`); as que citavam as três funções foram reescritas para o comportamento ou para o conjunto (nenhuma apagada por ter parado de aplicar), com fronteira de palavra: `like '%e_admin%'` casa dentro de `empresas_de_admin` e viraria falso positivo.
- ✅ **Os tipos e o app**: as três saem de `src/lib/types/database.ts` à mão (o gate `db:types:diff` 133 → 130) e a entrada `papel_atual` de `src/lib/supabase/rpc.ts`; os comentários de `src/**` que descreviam o piso de hoje foram corrigidos (só comentário). O espelho TS `eAdmin`/`podeEscrever` de `src/lib/auth/papeis.ts` **fica**: é do app, sobre o cargo da empresa do contexto da sessão, e não depende do banco.
- ✅ **Os documentos**: a emenda F72B da `MATRIZ-REGRAS.md`, `ARQUITETURA.md` §4, os `CLAUDE.md` de `src/lib/auth` e `supabase`, o Anexo F72B do `RUNBOOK-BANCO.md`, este índice, as frases revogadas de `docs-vivos.test.ts` e a ata.

**Não entra.** A F73; escrita por filial (as seis de `k_recorte_unidade` ficam como estão); qualquer policy fora das 24; o espelho TS do cargo. **Backlog:** os comentários **dentro do corpo** de `guarda_acervo`, `membros_guarda_dev` e `profiles_guarda_dev` ainda citam `e_admin()`/`e_dev()` — só saem quando alguma fase recriar essas funções (reescrever o corpo só para trocar um comentário seria mexer em função de produção sem motivo).

**Entregas.** Migrations `0254`–`0258`, `supabase/rollback/F72B-desfaz.sql` e `tests/f72b_rollback.sql`, `supabase/tests/catalogo_policies.sql`, `catalogo_secdef.sql` e o roteiro novo `cargo_por_conjunto.sql`, `src/lib/validators/cargo-sem-empresa-f72b.test.ts` e `rollback-f72b.test.ts`, o bloco `f72b` do `conta-a-conta.mjs`, o injetor, `docs/MATRIZ-REGRAS.md`, `docs/RUNBOOK-BANCO.md` (Anexo F72B), `docs/PLAN-F72B.md`, `docs/f72b-evidencias/`, [`RELATORIO-F72B.md`](RELATORIO-F72B.md) e a versão `1.85.0`.

**Pronto quando.** Nenhuma policy de `public` ou de `storage` cita `papel_atual()`, `e_admin()`, `pode_escrever()` ou `e_dev()`, conferido pelo catálogo e não por grep; as 24 estão na forma exata do conjunto e as outras 38 byte a byte; as três funções não existem (146 → 143, 92 → 89, 133 → 130); o conta a conta com divergência 0 antes e depois de cada lote; `cargo_por_conjunto.sql` verde; a janela da `0258` com Δ = 0. ✅ Medido na mesa (PGlite), no ensaio e em produção em 10/12/2026; o `RELATORIO-F72B.md` registra.

**Trava.** A asserção invertida (6a, 6a-quinquies, 6b, 16a/16b e 1c/1d) + a trava de mesa `cargo-sem-empresa-f72b.test.ts` + o roteiro de comportamento + as quatro mutações do injetor + `docs-vivos.test.ts` com as frases da fase em `REVOGADAS`.

**Dependências.** Todas, a F72 em especial (o molde: o conta a conta, o catálogo e o rollback de um arquivo).

**Risco.** Se a forma de uma das 24 estiver errada, uma escrita legítima deixa de passar (42501) ou, pior, uma ilegítima passa. Em vez de uma migration única, quatro lotes com `lock_timeout` de 2 s, o conta a conta antes e depois de cada um e o catálogo exigindo a forma exata; e a mudança que apaga função (`0258`) é a última, separada por deploy, prova estática e janela de 30 minutos.

**Reversão.** `F72B-desfaz.sql`, sempre pelo conteúdo EXATO do arquivo testado no CI (uma transação). Antes do merge: o arquivo. Depois do deploy e antes da `0258`: o revert do PR e o deploy primeiro, depois o arquivo. Depois da `0258`: o arquivo (o app não chama as três, então a ordem contra o app não importa). Detalhe no Anexo F72B do [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md).

---

### F73 — O piloto

**Objetivo.** Pôr o segundo cliente no ar com rede de segurança, e declarar o que custa dinheiro.

**Entra.**

- **Pré-requisitos DE CUSTO, declarados aqui e só aqui** — a preparação e a virada inteiras foram R$ 0:
  - **Supabase Pro** (PITR, sem pausa por inatividade, `statement_timeout` configurável, pooling);
  - **SMTP próprio** — é o limite do Free que **morde primeiro**, e não é o banco: o remetente embutido trava o convite dos operadores **na primeira empresa real**. Dependência nova ⇒ ata em `DECISOES.md` com sua aprovação;
  - possivelmente WAF na Vercel para a porta pública;
  - **um projeto de ensaio que não se apaga sozinho** — hoje ele pausa após uma semana sem requisição, e a ata da F36 registra por escrito que *"o ensaio rodou contra PRODUÇÃO em transação desfeita"*. Os 2 projetos do Free já estão ocupados por produção + ensaio.
- **Restauração POR TENANT**, desenhada e ensaiada. Ela não existe hoje nem em desenho: o restore que o Supabase oferece é do **projeto inteiro**, e usá-lo levaria os outros clientes de volta ao ponto do backup. No multiempresa a restauração é quase sempre parcial. Reusa o restaurador da F54.
- **Canário de isolamento no smoke agendado** (F55): a Parte B roda com sessões de **dois tenants reais** e afirma que cada um vê só o seu. Só produção tem os dois clientes de verdade, e é a única forma de o canário existir.
- Onboarding do cliente: criar a empresa, criar as filiais, subir os apelidos do De→Para (F56), rodar o import de startup, conferir as contagens. **O cliente é informado, por escrito, de que a emissão de termo `.docx` não está disponível** (decisão 7) e de quando estará.
- **Retenção declarada** de `import_logs.correcoes`, `eventos_admin.detalhe`, `relatorios_gerados.dados`, `backups_migration` e do bucket de backups — as três perguntas de LGPD que um cliente com jurídico faz (quanto tempo guarda, quem alcança, como se apaga o dado de um titular). Hoje as três respostas são *"para sempre / qualquer admin / não se apaga"*, e há **13 meses de snapshots semanais congelando nome de funcionário em jsonb**. Policy de DELETE por `e_dev()` + ferramenta nomeada na Zona destrutiva que apague a linha **e** o objeto do bucket. O backup de import domina o Storage (22 MB de 27 MB) e no produto cresce mais rápido, porque o import vira a porta de entrada com re-imports.
- **`SUPABASE_ACCESS_TOKEN` rotacionado** — o token passou por sessões de agente e por arquivos de trabalho, e é a primeira pergunta de qualquer diligência de segurança.
- **A decisão de produto sobre a mesa de conflitos**, tomada agora, com a planilha real do primeiro cliente na mão (§7, item 12).
- *(Nota F69, 01/12/2026 — o que a F69 deixou para o piloto.)* (1) **A conta compartilhada entre clientes REAIS.** A F69 provou a
  regra com duas empresas fictícias no CI (convite vincula sem link; link de acesso só pela plataforma; ban só sem vínculo ativo;
  e-mail de domínio de A recusado no vínculo de B); com clientes reais, a primeira conta nas duas empresas é o caso a observar.
  (2) **O cadastro público está LIGADO nos dois projetos** (`GET /auth/v1/settings`, 01/12/2026: `disable_signup: false`,
  `mailer_autoconfirm: false`, provedor `email`) e deve ser DESLIGADO ("Allow new users to sign up", no painel do Auth, do
  Johnny) antes do piloto: depois da contração, quem se cadastra nasce só com o perfil e não lê nada, mas o gatilho aceita o
  domínio de ALGUMA empresa, então o cadastro público ainda cria perfis sem convite (órfãos, sem vínculo). O convite e o `generateLink` não passam pela
  checagem de `disable_signup` (só o `/signup` passa). (3) **O canário de isolamento** da Parte B pode usar `conta_por_email` e
  `contas_da_empresa` como leitura de "o que cada tenant vê".

- *(Nota F69B, 04/12/2026 — o que a F69B deixou para o piloto.)* (1) **A primeira empresa nova nasce com um admin próprio**
  (01/12-5). A plataforma não conta na trava do último administrador e não é membro: se a empresa nova nascer só com a plataforma
  operando, ela não tem NENHUM `admin` e a trava recusa tudo o que mexeria nela (rebaixar, desativar, apagar). O procedimento de
  nascimento da empresa cria o primeiro admin (conta convidada pela plataforma, `vincular_conta` com cargo `admin`) ANTES de
  qualquer outra coisa, e o roteiro do piloto confere "a empresa tem 1 admin ativo". O cargo `dev` não se concede a ninguém dela.
  (2) **O resumo de integridade é do SISTEMA.** `checagens_integridade_resumo()` e `ledger_de_migracoes()` (`0229`) servem a todo
  membro ativo de qualquer empresa com os totais do sistema inteiro (só contagem, sem amostra); com duas empresas, um membro de A
  veria os totais de B. Hoje, com uma empresa, é o mesmo número. A F73 decide o "resumo por empresa" (a Parte B do `saude.yml`, a
  conta do smoke) antes do primeiro cliente real. (3) **A conta da plataforma não é gerida por empresa nenhuma:** o admin do
  cliente não a vê nem a edita; só a plataforma age sobre o próprio acesso, por migration (RUNBOOK, Anexo F69B).
- *(Nota F70B, 08/12/2026 — o que a cara da empresa deixa para o piloto.)* (1) **As telas sem sessão** (login, definir senha,
  confirmar e-mail, `not-found` e erros da raiz) mostram a marca da WAP por decisão (08/12-4): ao entrar o cliente real, a decisão
  volta (a marca neutra do produto, ou a da empresa do convite). A porta `/r/<empresa>` já mostra a marca do endereço. (2) **Uma
  empresa nova ganha sigla, cor e régua por MIGRATION** (não há tela): a sigla é obrigatória (23502 sem ela), a cor é opcional (nulo
  = o amarelo do produto, e qualquer hex que o admin cadastre sai da derivação com o contraste garantido), a régua do patrimônio tem
  default 7 (RUNBOOK, Anexo F70B). (3) **Liberar o termo de uma empresa = migration com os modelos dela**
  (`empresas_com_modelo_de_termo()`, `0192`): a tela acompanha sozinha pelo `emite_termo` do contexto, sem mudança de código. (4) **O
  crédito** é do produto (08/12-3): nada a decidir. (5) **A régua de custo do contexto** com dezenas de empresas: a função lê
  `empresas` e a lista de modelos por linha alcançável. (6) **O prefixo de exemplo do patrimônio** é a sigla com forma de prefixo
  (2 a 4 letras); uma sigla de 5 ou 6 caracteres, ou com dígito, cai no neutro `AB`.

- *(Nota F71, 09/12/2026 — o que a F71 deixa para o piloto.)* (1) **A primeira empresa nova vê as versões a partir da data dela:** a `0248` devolve para ela o dia da criação (fuso de São Paulo), e a empresa de origem (a WAP) segue vendo a lista inteira. O piloto confere, com a conta do primeiro admin da empresa nova, que a tela Versões começa na data certa (ou mostra o estado vazio se ainda não houve versão nova). (2) **As telas sem sessão** (login, `/auth/**`, a porta) **ainda mostram a marca da WAP** (08/12-4, e a spec v2.0 diz isso como "ainda não existe"): ao entrar o cliente real a decisão volta, junto com a nota da F70B. (3) **Os nomes de filial dos exemplos da ajuda** (Matriz, Linhares, Afonso Pena) e o exemplo de patrimônio `WAP0001234` ficaram por decisão (09/12-6); trocá-los é do piloto, **só se o cliente pedir**, com a mesma regra contada de `sem-sigla.test.ts`.
- *(Nota F72, 10/12/2026 — o que a F72 deixa para o piloto.)* (1) **A leitura de toda empresa é o recorte, sozinho.** Desde a `0249`–`0253` as 19 policies de leitura não têm o piso: o isolamento da leitura entre a WAP e o cliente novo depende SÓ de `empresas_do_membro()` e da membership dele; o "canário de isolamento" da Parte B (acima) afirma exatamente isso com sessões reais. (2) **O passo "Isolamento entre empresas" já roda em todo CI** (job `banco-sem-docker`, antes do passo cheio) com duas empresas fictícias: a F73 não cria o isolamento, acrescenta o par real em produção. (3) **O bloco conta a conta da F72** (`conta-a-conta.mjs`, `f72-antes`/`f72-depois`) é o molde de "nada mudou para a WAP" ao entrar a segunda empresa: a mesma contagem, com a empresa nova no universo. (4) **A trava de predicado literal `true`** (`using-true-f72.test.ts`) vale para a migration que criar as policies de qualquer coisa nova do piloto: não há como afrouxar uma leitura para "todos" sem reprovar. (5) **O bucket `termos` já lia pela linha desde a `0198`**: a linha do R-ACC-21 que ainda diz "perfil ATIVO" é a história; não há piso de Storage a revogar no piloto. (6) **Os 24 pisos de cargo seguem nas policies de escrita** até a F72B decidir; a segunda empresa não depende disso (os dois conjuntos já são por empresa).
- *(Nota F72B, 10/12/2026 — o que a F72B deixa para o piloto.)* (1) **O banco já não tem cargo sem empresa.** Desde a `0254`–`0258` as 24 policies de escrita e de `/admin` decidem só pelo conjunto do cargo (`empresas_de_admin()` ou `empresas_de_escrita()`), e `e_admin()`, `pode_escrever()` e `papel_atual()` não existem (funções de `public` 146 → 143; `security definer` 92 → 89): o cargo é lido SÓ por `papel_na_empresa(uuid)`, `e_admin_na(uuid)`, `pode_escrever_na(uuid)`, `e_dev_na(uuid)` e pelos conjuntos `empresas_do_membro()`, `empresas_de_escrita()`, `empresas_de_admin()` e `unidades_de_escrita()` (todos com o ramo da plataforma). Não há mais o caso "o cargo mais forte de OUTRA empresa vale aqui" para a F73 raciocinar. (2) **A prova de isolamento da ESCRITA com uma segunda empresa REAL em produção é da F73:** a F72B a provou com duas empresas fictícias (`cargo_por_conjunto.sql`, admin, operador, consulta, desativado, tirado, arquivado, admin de outra empresa e a plataforma × as 24) e com o conta a conta `f72b` (31 expressões, divergência 0), e a F73 acrescenta o par real — o canário de isolamento da Parte B deve afirmar também a ESCRITA, não só a leitura. (3) **Uma migration nova não recria as quatro funções** (`e_admin`, `pode_escrever`, `papel_atual`, `e_dev`): a trava `cargo-sem-empresa-f72b.test.ts` e o catálogo (`catalogo_secdef.sql` 1c) reprovam. (4) **O espelho TS `eAdmin`/`podeEscrever` fica** (`src/lib/auth/papeis.ts`): é do app, sobre o cargo da empresa do contexto da sessão. (5) **Backlog herdado:** os comentários dentro do corpo de `guarda_acervo`, `membros_guarda_dev` e `profiles_guarda_dev` ainda citam `e_admin()`/`e_dev()`; saem quando alguma fase recriar essas funções.

**Pronto quando.** Um restore por tenant voltou de verdade, uma vez, com termo `.docx` incluído; o segundo cliente opera uma semana e o canário roda sem acusar nada.

**Trava.** `backup-formato.test.ts` estendido; `cobertura.test.ts`; a asserção de isolamento no smoke, com trava de texto que falha se a seção sumir.

**Dependências.** Todas.

**Risco.** O ensaio de restauração é a coisa que se adia para sempre. Mitigação: é o critério de pronto da fase; sem ele a fase não fecha, e sem a fase não há piloto.

**Reversão.** A segunda empresa é criada e apagada na mesma janela, com backup e contagens.


---

# § 8 — Conflitos resolvidos

Vinte pontos em que as três arquiteturas discordaram, ou em que a leitura ingênua erra. Cada um com a decisão e **por que a alternativa perde**.

**1. Teste de componente: antes ou depois de refatorar?** → **Antes (F45), e só o grau 1**: `renderToStaticMarkup` de `react-dom/server`, que já é dependência, sob o Vitest em `node` que já existe, com `test.projects`. *A alternativa perde porque:* refatorar `mesa-conflitos.tsx` e os diálogos de admin sem rede é trocar dívida por risco, e o grau 2 (jsdom + testing-library + plugin-react) exige aprovação e não é pré-requisito de isolamento nenhum.

**2. `empresa_id` cedo ou tarde?** → **Tarde na sequência (F63), e em lotes de 3 a 4 tabelas.** *A alternativa perde porque:* a coluna é barata; o que é caro é a policy e a FK composta, e elas exigem o preenchimento perfeito. Pôr a coluna cedo não destrava nada e obriga o gate de tipos a conviver com uma coluna que ninguém usa por dezoito fases.

**3. Separar os significados de filial antes ou junto da virada?** → **Antes (F57), e é o item cujo custo cresce de forma irreversível.** *A alternativa perde porque:* hoje é refatoração de tipos com o compilador de rede e zero mudança de comportamento; depois é a mesma refatoração na fronteira de autorização, em produção, com dois clientes. E o argumento decisivo é o quarto significado: o recorte de leitura não tem lugar para nascer, e se nascer dentro de `filtros/filial.ts` — cuja convenção declarada é `[] = sem recorte` — `?empresa=todas` vira chave mestra sem erro nenhum.

**4. Revogação do piso: fase perigosa própria, ou conjunção seguida de remoção?** → **Conjunção (F66) e depois remoção (F72).** *A alternativa perde porque:* concentra num único commit uma mudança que não pode ser ensaiada em `begin/rollback` contra produção, cujo rollback não é garantido pelo `statement_timeout` de 8 s, e cuja reversão tem prazo de minutos. Dividindo, a parte que introduz o predicado é reversível com calma e provada por roteiro por semanas, e a parte que apaga o piso é uma linha por policy, em lotes, com o predicado novo já medido no ar.

**5. Renomear `filiais` → `unidades`?** → **Não na tabela. Na UI, decisão adiada para o §9.** *A alternativa perde porque:* renomear é DDL instantânea, e o custo não é esse — é a falsa sensação de progresso. Depois de um `rename column` o compilador aponta os 275 arquivos e fica **mudo** sobre o `.eq('empresa_id')` que falta em cada um. E se uma view de compatibilidade `create view public.filiais …` for criada, ela precisa **obrigatoriamente** de `with (security_invoker = true)`: sem isso roda com o privilégio do dono e **bypassa a RLS de tenant**, abrindo por conveniência de transição exatamente o buraco que a fase existe para fechar.

**6. Sistema de design: fase dupla, cortado, ou enxuto?** → **Enxuto (F61).** *As alternativas perdem porque:* cortar tudo deixa `Marca` com `text-black` fixo e `WAP` no JSX, e deixa `components/admin/` e `components/relatorios/` isentos da régua **por construção** — os dois diretórios onde a UI de tenant vai nascer e onde vive a superfície do visualizador. Duas fases inteiras incluem a decomposição de quatro componentes gigantes que não são pré-requisito de isolamento nenhum.

**7. Trocar o aplicador de migrations em produção?** → **Não. Trava de hash sem dependência (F46), e a dívida A fica registrada como aberta.** *A alternativa perde porque:* `supabase db push` **já é proibido por escrito** e a CLI local aponta para o ensaio — não há ferramenta insegura para trocar; o ledger é furado porque o MCP grava timestamps, e um aplicador novo cria um **quarto** esquema de identificação em vez de conciliar os três; e `pg` **não está no `package.json`**, o que faria a fase violar a decisão 4. O `migrations.lock.json` + teste Vitest entrega a parte que importa (migration aplicada não se edita) a custo zero.

**8. Reescrever as 12 policies de escrita para o padrão içado, como "ensaio"?** → **Não. Só a trava (F59).** *A alternativa perde porque:* o ensaio não está na reescrita, está na trava — `policies-initplan.test.ts` impede o antipadrão de nascer sem tocar uma policy de produção. A `0107` mediu −45% numa policy de **escrita**, que toca poucas linhas, num sistema de nove usuários: são milissegundos. Reescrever autorização em produção por valor pedagógico é risco sem retorno.

**9. `p_filiais smallint[]` obrigatório quebra o `estoqueForaDasColunas`?** → **Quebraria se feito ingenuamente; a RPC nova tem dois níveis via `grouping sets`.** *A alternativa perde porque:* "consolidado = a soma do array que eu passei" faz o número de divergência virar sempre 0 e mata em silêncio uma feature declarada da F44 — e o teste correspondente passaria, com a tela mentindo.

**10. Filtrar `buscarEstornosAteData` por filial?** → **Não.** *A alternativa perde porque:* `estornar_movimentacao_com_itens` grava a filial **ATUAL do ativo** (`0122:205-219`), não a da movimentação estornada. Um ativo que saiu na Matriz, foi transferido para a Serra e teve a saída estornada gera estorno com `filial_id = Serra`; filtrar apagaria silenciosamente a marca "estornada" no relatório da filial de origem. O comentário do código já diz isso.

**11. Criar `lanc_item_ordem_lista_idx`?** → **Não; consertar o harness.** *A alternativa perde porque:* os 708 ms que motivam o índice foram medidos sobre um `SELECT` **sem `WHERE` nenhum** (`medir-itens.mjs:687-695`), forma que a tela nunca emite — a tripla completa só é pedida junto com igualdade em `item_id` e `filial_id`, e `lanc_item_item_filial_idx` já serve. Enquanto o harness medir uma forma que o app não produz, vai continuar produzindo conclusões falsas nas duas direções.

**12. Ligar `force row level security`?** → **Não; vira regra escrita.** *A alternativa perde porque:* em `profiles` derruba o sistema com 42P17 em toda leitura, para todo mundo ao mesmo tempo (`papel_atual()` lê `profiles`, a policy de `profiles` chama `papel_atual()`, e o ciclo só não fecha porque a função roda como dono). Em `ativos`, `pendencias_item` e `movimentacoes` quebra `aplicar_movimentacao` e o trigger da `0051`, que escrevem fora de policy contando com o bypass do dono. Com `membros` (decisão 6) o motivo dobra: as funções de conjunto leem `membros` e são chamadas pela policy de `membros`.

**13. Aposentar a mesa de conflitos entre filiais?** → **Não decidir agora; registrar a disputa.** *A alternativa perde porque:* dois documentos internos discordam — o `PLANO-PRODUTO-MULTIEMPRESA.md:57` (14/08) diz "WAP-ismo, não nasce no produto"; o `SYSTEM-DESIGN-ACERVO-2026-08-31.md:352` (31/08, mais recente) diz "com planilhas reais de terceiros a probabilidade de precisar dela é alta; o desenho existe e está provado, não jogue fora". Um plano não resolve sozinho uma decisão de produto que dois documentos disputam, e ela depende de um dado que ninguém tem: como são as planilhas do primeiro cliente. **Entrega concreta:** ata em `DECISOES.md` nomeando os dois documentos e as duas conclusões, e uma linha no bloco da F24 do `CLAUDE.md` apontando para ela — hoje o `CLAUDE.md` descreve a mesa em três parágrafos e **não tem ponteiro nenhum** para a discussão. O que vale em qualquer desfecho está na F65/F67.

**14. Converter enum para `text + CHECK`?** → **Não.** *A alternativa perde porque:* o argumento é bom (`alter type … add value` não pode ser usado na mesma transação que o cria, e o projeto pagou isso três vezes), mas os enums estão em produção com 126 migrations de história, views e funções dependentes. Registre a lição no runbook; não faça a conversão.

**15. Copiar `e_membro(empresa_id)` do repositório irmão?** → **Não.** *A alternativa perde porque:* é o único ponto em que o WAP está **à frente** do Acervo — lá as 25 policies usam o predicado avaliado por linha, e a auditoria içável estava planejada numa fase que nunca rodou. A `0107` do próprio WAP já mediu a diferença (`cost=164.50 → 89.76`) numa policy de **escrita**; em policy de **leitura** sobre `ativos` seria uma chamada plpgsql `security definer` por linha, em toda página, num Supabase Free. `policies-initplan.test.ts` (F59) existe para tornar isso impossível.

**16. `ignoreCommand` do `vercel.json` como gate?** → **Não; required checks (decisão 8).** *A alternativa perde porque:* é mecanicamente errado — o `ignoreCommand` é avaliado **uma vez**, no push, e sair 0 significa "não construa este commit"; a Vercel não reavalia. Um script que sai 0 enquanto o CI não terminou **cancela** o deploy daquele commit para sempre, não o adia. E fica dito, sem fingir cobertura: o required check mora fora do repositório e **nenhuma trava interna impede que o desliguem no painel**.

**17. `diff -u` estrito de `database.ts`?** → **Não; comparação por conjunto.** *A alternativa perde porque:* `PostgrestVersion` vem do servidor; o arquivo já foi editado cirurgicamente à mão de propósito (`DECISOES.md:448`); e produção tem objeto que nenhuma migration cria. Um passo de CI que falha por motivo legítimo é desabilitado na terceira vez.

**18. `profiles.empresa_id` ou tabela `membros`?** → **`membros`, com o cargo dentro dela (decisão 6 do Johnny).** *A alternativa perde porque:* `profiles.empresa_id` + cargo global não representa `@stefanini.com` sendo admin na WAP e consulta num segundo cliente — e esse é o modelo dominante do mercado que este produto vai encontrar, **já dentro do sistema hoje**. O argumento de que "trocar depois é uma função" é falso: `papel` mora em `profiles` (`0061:63`), e migrá-lo depois toca `papel_atual()`, `e_admin()`, `e_dev()`, `pode_escrever()`, `pode_escrever_filial()`, as 5 RPCs de gestão, `handle_new_user`, `operador_filiais` e as 54 policies. O preço de fazer certo é a F62 ser a fase mais pesada da virada; o preço de fazer depois é fazer isso com clientes dentro.

**19. Onde nasce o roteiro de isolamento?** → **O esqueleto na F48** (grants espelhados, convenção de honestidade, varreduras schema-wide, que valem hoje); **os cenários A↔B na F62.** *As alternativas perdem porque:* escrevê-lo inteiro na preparação produz um `✓` vazio com uma empresa — falsa segurança, que é o defeito que ele existe para evitar. Escrevê-lo só na virada perde as varreduras que já valem e a maquinaria de grants, que é a parte trabalhosa.

**20. Mover os objetos do bucket `termos` para prefixo de tenant?** → **Não; fechar pelo join com `termos_gerados`.** *A alternativa perde porque:* obrigaria a mover N objetos de produção com `arquivo_path` casado por **igualdade de string**, e a janela em que o par path↔linha fica quebrado é exatamente a que desarma a proteção de escrita (`coalesce(…, true)`). Para `backups-import` vale o oposto e por motivo verificável: lá o caminho é artefato de operação passada e `import_logs.backup_path` guarda o literal, então os antigos continuam resolvendo — por isso ele ganha prefixo e o `termos` não.

---

# § 9 — O que fica deliberadamente de fora, e por quê

Um plano que só acrescenta é covarde. Estes itens apareceram no dossiê, têm mérito, e **não entram** — cada um com o motivo e o destino.

**Backlog PATCH (entregas avulsas, para as tardes entre fases — nenhuma destrava a virada nem fica mais cara por causa dela):**

- *(Nota F65, 23/09/2026 — decisão 3 do Johnny.)* **O seed com duas empresas fictícias** (a nota F62 da ficha F65) e a
  trava `scripts/seed.test.ts`, com o `onConflict: 'nome_chave'` de `scripts/seed.ts:886`, que passa a
  `'empresa_id,nome_chave'` (o unique por empresa da `0172`/`0174`; o seed não roda em banco nenhum até lá).
- *(Nota F65 — do `RELATORIO-F60.md`.)* **A paginação keyset e a troca `created_at desc, id desc` → `ordem desc`** nas
  listas de movimentação: muda a ordem VISÍVEL no empate, e por isso é entrega própria, com o operador avisado.
- *(Nota F73, 11/12/2026 — decisão da ordem F73, item 8.)* **O provador de concorrência com duas conexões** que a quarentena
  `conflito-serializacao-por-advisory-lock` (`scripts/db/mutacoes.mjs`) exige: dois `psql` travando as mesmas linhas em ordens
  opostas, para que remover o `pg_advisory_xact_lock` de `apagar_ativos_conflito_filiais` derrube um cenário. A F55 a mandou para
  a F73 contando com o canário; o canário abre uma sessão por empresa EM SÉRIE e mede isolamento de leitura, não concorrência —
  a capacidade continua sem dono e vira entrega avulsa (um harness em Node do tamanho do `run-mutation-tests.mjs`).

- **A decomposição de `PassoMovimentacao` (29 props, 10 callbacks).** Dívida real de manutenção e testabilidade. Se for feita, o contexto para o estático nasce em `nova/contexto.tsx`, **nunca** dentro de `nova/config.ts` — que é módulo puro testado e viraria dependente de React (a armadilha do `checklist-lote.ts`, registrada no `CLAUDE.md`). E `validarLote` extraída como função pura **antes** de mexer nas props.
- **`nova-compra-form.tsx` (1.412 linhas, 32 `useState`) e `importar-wizard.tsx` (1.041, 13 `useState`).** O que vale sozinho é extrair `camposObrigatoriosFaltando()` e `ORDEM_CAMPOS_OBRIGATORIOS` para `src/lib/ativos/obrigatorios.ts` — hoje elas decidem o foco num formulário de 1.412 linhas **sem teste nenhum**. **Não** mexer no `agoraRascunho`: a divergência com o wizard é decisão documentada (congelar no instante da LEITURA vs. da MONTAGEM), e a guarda `&& agoraRascunho` já impede o "salvo há 56 anos".
- **A régua de layout nos outros prefixos.** A F61 destrava `admin/` e `relatorios/`; os demais ficam nomeados, com motivo escrito e catraca. Converter 100+ arquivos legados não é pré-requisito de isolamento.
- **A máquina de rascunho unificada.** A terceira cópia (`conferencia-estoque.tsx:147-159`) perdeu debounce e flush — mas o efeito real é uma serialização JSON por tecla, não perda de dado (a gravação é síncrona). O que a F61 leva é só o `chaveDoEscopo`.

**Recusados por conflito com decisão registrada:**

- **Migrar os formulários para react-hook-form.** É verdade que são duas dependências para **um** uso (`editar-ativo-dialog.tsx:101`) e que esse único uso **não passa `zodResolver`** (zero ocorrências em `src`). Mas migrar `nova-compra-form` sem teste de interação é trocar dívida por risco, e o repositório irmão — que teve a chance de fazer melhor do zero — produziu um formulário de 1.314 linhas com 24 `useState`. Não é colheita. **Vale apresentar as duas opções sobre a dependência** (adotar de verdade ou remover), porque remover dependência aprovada também é decisão sua.
- **Trocar o `<datalist>` por listbox própria.** `campo-colaborador.tsx:24-28` registra por escrito: trocar por Popover/Command mexeria no Enter do wizard, que *"tem história — aceitar a sugestão com Enter no Chrome dispara o keydown da página e pularia direto para a Revisão"*. E são **três** implementações, não duas. O que vale, se algum dia: fundir as duas de `datalist`.
- **Mudar a semântica do consolidado** (toda movimentação contando em uma unidade só, como no repositório irmão). O WAP conta transferência nas **duas** filiais, deliberadamente, e há treze meses de relatórios congelados com esses números. Mudar isso reescreve o passado.
- **Trocar a busca de `/ativos` para prefixo.** Desfaz explicitamente a correção da F27/B5, que existe porque colar a service tag na busca devolvia vazio. Ou se habilita `pg_trgm` (extensão nativa, R$ 0, mas exige aprovação registrada), ou não se mexe.

**Recusados por serem do piloto, não da preparação:**

- **Supabase Pro, SMTP próprio, WAF, projeto de ensaio persistente.** Aparecem uma vez, na F73, e em lugar nenhum antes. A regra de R$ 0 vale para as 28 fases.
- **jsdom, `@testing-library/*`, `@vitejs/plugin-react`.** Grau 2 do teste de componente. Vira proposta escrita depois do piloto.
- **Agregador de erro (Sentry ou similar).** Num sistema de nove usuários, alerta por taxa de erro nunca dispara; o que falta é sonda sintética, e a F55 a entrega com `instrumentation.ts` + `/api/saude` + smoke agendado, a custo zero.
- **Custom claims de empresa no JWT.** A ideia é boa (`auth.jwt()->>'empresa_id'` é grátis; ler `membros` é uma leitura por statement) e a **decisão** precisa estar escrita antes da primeira policy com `empresa_id` — está: as funções de conjunto leem a tabela, porque revogação valendo no request seguinte é propriedade que um multiempresa não pode perder. A **implementação** por claim é mexer no mecanismo de sessão de um sistema em uso diário, e a premissa "o Free já oferece ES256/RS256 e a troca é de configuração" tem de ser **conferida no painel** antes de virar plano (regra 6 do `CLAUDE.md`). Fica documentada como otimização pós-piloto.
- **Parametrização dos 7 modelos `.docx`** (decisão 7). Vira fase própria depois do piloto, e o §10 lista as quatro perguntas que ela precisa responder.

**E a última coisa, que é onde eu discordo do enunciado do próprio pedido.** Você pediu preparação que melhore o sistema "ao máximo". Este plano entrega preparação que torna a virada **segura** e que paga dívida cujo custo **cresce** com ela. Preparar ao máximo é o inimigo do plano: empilha no caminho crítico trabalho real que não destrava nada, e a fase que trava é sempre a que ninguém previu.

Se em algum momento a preparação precisar encolher, **a ordem de corte é**: F61 inteira (dói na F70, mas é dor de esforço, não de correção) → as partes de desempenho da F60 (mantendo `p_filiais` obrigatório, `cap` obrigatório e o keyset, que são o ensaio) → a segunda metade da F56 (mantendo o bloqueante honesto e os tetos derivados).

**Nunca corta:** F45 (sem portão, todo o resto é documentação), F46 (sem a trava de hash, a fila de vinte migrations é o vetor de erro mais caro), F51 (sem ela, cada guarda é outra cópia de ~400 linhas), F52 (uma condição fecha cinco RPCs de *takeover* de conta), F54 na parte dos `.docx` (o "backup obrigatório" é incompleto por construção, e isso é uma promessa falsa impressa na tela), F57 (o único item cujo custo cresce de forma irreversível) e F59 (a régua que decide a forma de 54 policies).

E se for para **acrescentar** uma coisa só, seria o injetor de mutações da F47 — é o único mecanismo deste plano que prova que os outros mecanismos funcionam.

---

# § 10 — Pendências que continuam suas

Perguntas que o plano não pode responder sozinho, agrupadas pelo momento em que travam alguma coisa.

**Antes da F70 (a UI multiempresa):**

1. **"Filial" vira "unidade" no rótulo que o cliente lê?** Custo medido: 519 ocorrências de "filial/filiais" nas 5.914 linhas de conteúdo de ajuda (549 em `src/lib/ajuda/` inteiro), cobertas por **424 asserções `toContain` de frase literal** em dois níveis. Recomendação: não trocar; se trocar, é fase própria.
2. **As ~5.900 linhas de conteúdo de ajuda** descrevem "filial" como escopo e citam Matriz e Linhares por nome. Elas são reescritas, congeladas como "ajuda da WAP" (invisível a outros clientes), ou o primeiro cliente opera sem ajuda?
   **Respondida em 09/12/2026 (F71, decisão 09/12-6 do Johnny; ata em `docs/DECISOES.md`):** nenhuma das três. A ajuda é **uma só, para todas as empresas, e não é reescrita por inteiro**: a F71 trocou só o que o censo apontou (`PLAN-F71.md` §4.4 e decisão 12) — o nome da empresa no texto vira "da empresa"/"da sua empresa", a lista de domínios de login vira "a aba **Domínios**, em Administração › Usuários", e a ajuda ganha a prosa de "Tirar da empresa" e da aba "Domínios". **Ficam** os exemplos de patrimônio (`WAP0001234`) e os nomes de filial dos exemplos (Matriz, Linhares, Afonso Pena); trocá-los é da F73, se o cliente pedir.
3. **"Desenvolvido por vmatusita"** no login e na sidebar de todo cliente: fica, sai, ou vira acordo comercial por cliente? (A F61 torna parametrizável; a escolha é sua.)
4. **`/versoes`**: a recomendação da F71 é torná-la página do provedor, visível só a `e_plataforma()`. Confirma?
   **Respondida em 09/12/2026 (F71, decisão 09/12-5 do Johnny; ata em `docs/DECISOES.md`):** **não** vira página só do provedor — a recomendação original ficou superada. A tela Versões é **por empresa**: a plataforma vê tudo; a empresa de origem (a primeira criada, hoje a WAP) vê tudo; uma empresa criada depois vê a partir do dia em que foi criada, inclusive; lista vazia mostra o estado vazio. É a função `versoes_visiveis_desde` (migration `0248`) e as entradas novas do registry, acima da `1.82.0`, seguem a linguagem neutra (`PLAN-F71.md` §5, decisões 1 a 4).

**Antes do piloto (F73):**

5. **Empresa é a razão social ou a marca?** O termo diz FRESNOMAQ, o sistema se chama WAP, e as duas coisas vão para campos diferentes de `empresas` — o plano prevê os dois campos, mas quem preenche o quê é sua decisão.
6. **A mesa de conflitos entre filiais** (§8, item 13): decidir com a planilha do primeiro cliente na mão.
7. **Retenção**: quanto tempo guardar `import_logs.correcoes`, `eventos_admin.detalhe`, os snapshots e os backups de import? Hoje a resposta é "para sempre".

**Quando os termos voltarem à pauta (pós-piloto):**

8. O termo de um cliente sai com a razão social, o CNPJ, o logotipo e o foro **dele**, ou o produto entrega um modelo genérico e o cliente assume o risco jurídico? (Lembrando que a despersonalização é maior do que parece: **"WAP" está fixo nos sete modelos, cabeçalho incluído** — não basta trocar "FRESNOMAQ".)
9. Se sair com os dele: os modelos saem de `src/templates/` para um bucket de Storage por empresa (bucket novo, policy nova, `outputFileTracingIncludes` fora, e a trava `modelos-docx.test.ts` morre), ou cada cliente ganha um build? Quem edita os modelos — você, por script, como a F25/F39 fizeram, ou o cliente?
10. Logotipo por empresa exige o *image module* do docxtemplater: o oficial é **pago**, o `-free` é MIT. Aprova a dependência MIT, aceita termo sem logotipo, ou entra o módulo pago?
11. `{pulsus}` é o MDM da WAP e está cravado no modelo de celular. Vira tag genérica (`{mdm}`), vira dado da empresa, ou some?

**Do produto, sem fase marcada** *(trazidas do §13 da `ESPECIFICACAO.md` na F71, 09/12/2026: eram perguntas abertas de julho sem item aqui)*:

12. **O PDF assinado do termo** (spec §13, pergunta 5): o sistema gera o `.docx` e a flag `gerado` mantém a cobrança, mas o fluxo gerar → enviar → assinar → **anexar** não existe. Entra (com o arquivo em Storage por empresa), ou a flag basta?
13. **O segundo administrador** (spec §13, pergunta 7): quem cobre férias e afastamento do administrador de uma empresa? A trava do último administrador é por empresa (`ADR-002` §23.2, item 3) e a plataforma não substitui o admin no dia a dia. Cada empresa é orientada a ter dois, ou fica a critério dela?

---

# § 11 — Mapa das fases

| Fase | Nome | Bloco | Toca produção? |
|---|---|---|---|
| F45 | O portão fecha, e o teste de componente ganha piso | A | não |
| F46 | A trava de hash das migrations e o CI de banco sem Docker | A | não |
| F47 | O injetor de mutações e o gate de deriva | A | migration aditiva |
| F48 | Os catálogos de segurança | A | não |
| F49 | A fronteira do servidor | B | código |
| F50 | A fronteira da leitura | B | migration aditiva |
| F51 | A decomposição da RPC de import | B | `create or replace` |
| F52 | As guardas de escopo no-op | B | `create or replace` |
| F53 | A ordem exata das movimentações | C | **backfill com janela** |
| F54 | O backup deixa de mentir, e a restauração é ensaiada | C | código + Storage |
| F55 | Observabilidade, sonda e alarme de integridade | C | migration aditiva |
| F56 | O import sem WAP-ismo e sem bomba | C | migration aditiva |
| F57 | Os quatro significados de filial, e o fim do fail-open | D | código |
| F58 | A fronteira tipada do banco | D | código |
| F59 | A doutrina do predicado, escrita e travada | D | não |
| F60 | O recorte que corta scan, e o custo do caminho quente | D | RPCs + índices |
| F61 | Os pontos de injeção da UI | D | código |
| — | **FRONTEIRA** | | |
| F62 | A raiz do tenant e o cargo por empresa | virada | **estrutura + backfill de cargo** |
| F63 | `empresa_id` no acervo (lote 1) | virada | aditiva |
| F64 | `empresa_id` no vocabulário e na infra (lote 2) | virada | aditiva |
| F65 | Integridade estrutural do tenant | virada | constraints + índices |
| F66 | As policies ganham o recorte, em conjunção | virada | 54 policies (inerte) |
| F67 | O cargo por empresa, as security definer e as destrutivas | virada | funções + RPCs (expandir/contrair) |
| F67B | Storage e Realtime por empresa | virada | Storage + publication |
| F67C | O fim do default (a escrita informa a empresa) | virada | 17 funções + 20 defaults (expandir/contrair) + 17 escritores do app + 703 INSERTs de roteiro |
| F68 | A porta pública por empresa (as duas funções de anon, a senha no banco, os gerados) | virada | 5 migrations (só expansão) + 2 funções de anon + rotas /r/** |
| F68B | O relatório ao vivo pela porta pública (a fonte de leitura, 25 pedidos, a projeção, a contração) | virada | 4 migrations de expansão (`0213`–`0216`) + 1 de contração (`0217`) + a montagem em `relatorios/montagem/` |
| F69 | Identidade e governança de contas por empresa (domínios por empresa, o vínculo no convite, a conta compartilhada, `queries/admin.ts` por empresa, a leitura de perfis por colega) | virada | 5 migrations de expansão (`0218`–`0222`) + 1 de contração (`0223`) + `handle_new_user` em duas etapas + admin |
| F69B | A plataforma fora de `membros` (as duas contas dev, `e_plataforma()`, as funções de conjunto, `existe_outro_admin_ativo`, o cargo dev fora da gestão por empresa) | virada | 6 migrations de expansão (`0224`–`0229`) + 1 de contração (`0230`, destrutiva, com backup) + rollback em dois arquivos |
| F70 | A empresa da sessão (o contexto, o cookie que só seleciona, o recorte da empresa, o seletor e o aviso, os índices de lista) | virada | 4 migrations aditivas (`0231`–`0234`) + código |
| F70B | A cara da empresa (a sigla, o nome e a cor da empresa na moldura com o contraste por construção, a régua do patrimônio por empresa, o termo na tela, a marca na porta pública) | virada | 4 migrations aditivas (`0237`–`0240`) + 1 de contração (`0241`, planejada, PR próprio) + código |
| F70C | A governança na tela (os domínios de cada empresa numa aba, escritos só pela plataforma; "Tirar da empresa" com o vínculo encerrado e o reconvite que reabre; a reconciliação do login com o banco; a 14ª checagem fora do alarme; as contas do suporte no `/dev`; o "(suporte do sistema)" pelo conjunto) | virada | 6 migrations aditivas (`0242`–`0247`) + código; sem contração |
| F71 | Os documentos alcançam o sistema (a spec com a camada de empresa, a `PLANEJAMENTO` e a `ARQUITETURA`, o `CLAUDE.md` enxuto com a trava do mapa, o índice gerado da ata, as versões por empresa, a ajuda sem o nome da empresa, o espelho que sai, as duas travas de documento) — ✅ v1.83.0 (09/12/2026) | virada | 1 migration aditiva (`0248`) + docs + código |
| F72 | A revogação do piso de leitura (as 19 policies de leitura ficam só com o recorte; o conta a conta lote a lote; o catálogo invertido; o passo "Isolamento entre empresas" no CI; a trava de predicado `true`; o rollback de um arquivo) — ✅ v1.84.0 (10/12/2026) | virada | 5 migrations aditivas (`0249`–`0253`, só `alter policy`) + docs + testes |
| F72B | Os pisos de cargo (as 24 policies de escrita e de `/admin` ficam só com o conjunto do cargo; `e_admin()`, `pode_escrever()` e `papel_atual()` saem; o catálogo invertido; o roteiro de comportamento; o conta a conta lote a lote; o rollback de um arquivo) — ✅ v1.85.0 (10/12/2026) | virada | 4 migrations aditivas (`0254`–`0257`, só `alter policy`) + 1 de contração (`0258`, `drop function` das três) + docs + testes |
| F73 | O piloto | virada | segundo cliente |

**Dezessete fases de preparação. Dezenove de virada** *(contagem refeita na F72B, 10/12/2026: a tabela tem dezenove linhas abaixo da FRONTEIRA, da F62 à F73, com as fichas B e C e a F72B; a frase dizia quinze e não acompanhou as fichas que entraram depois dela)*. **Uma fronteira, no fim da F61, a partir da qual nada do que veio antes foi desperdiçado.**
