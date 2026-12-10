# F72 — A janela: os três cenários de sessão viva (fato 11)

Ficha de origem: `docs/PLANO-MULTIEMPRESA.md:2609-2612` (os três cenários). Escopo: apagar o piso `(select public.papel_atual()) is not null` das 19 policies de SELECT, em 5 migrations (0249–0253), sem mudar função nenhuma.
Medido só no código e no catálogo versionado; nenhum banco foi consultado e nenhum `.env*` foi aberto.

## 0. A premissa que sustenta os quatro cenários: o piso é redundante

- `empresas_do_membro()` devolve as empresas onde o chamador tem `membros` ativo com perfil não arquivado, mais todas as empresas se for a plataforma (`supabase/migrations/0225_piso_e_conjuntos_da_plataforma.sql:62-78`).
- `papel_atual()` olha o mesmo `membros` ativo com perfil não arquivado e devolve o cargo, ou `'dev'` para a plataforma (`0225:29-50`).
- Uma linha só satisfaz `empresa_id = any(array(select empresas_do_membro()))` se o conjunto não for vazio. Conjunto não vazio implica membro ativo com perfil não arquivado, ou plataforma. Nos dois casos `papel_atual()` não é nulo.
- Logo o piso é verdade sempre que o recorte é verdade, e o conjunto de linhas visíveis é idêntico antes e depois da troca. A fase não muda o que ninguém lê. O que muda é o texto da policy e o lock durante a troca.
- Fonte do plano: `docs/PLANO-MULTIEMPRESA.md:2600` ("O predicado novo está no ar, medido e provado desde a F66").
- Não verifiquei policy por policy neste arquivo (tarefa de outro item do censo A). Esta é a prova por desenho das funções. PENDÊNCIA: confirmar nas 19 que a forma é exatamente `piso and recorte`, sem `or` que mude a conta.

## 1. REALTIME

**Caminho de leitura.**
- `src/components/relatorios/realtime-refresh.tsx:70-73` assina `postgres_changes` em três tabelas, só `INSERT`, no schema `public`, com `filter: empresa_id=eq.<uuid>` (`src/lib/relatorios/assinatura-realtime.ts:42-46, 65-69`).
- Ele roda no navegador com `createClient` de `@/lib/supabase/client` (`realtime-refresh.tsx:5, 46`), logo como `authenticated`. Ao receber o evento só faz `router.refresh()` com debounce de 2 s (`realtime-refresh.tsx:53-63`). O payload da linha não é desenhado.
- Montado em `src/app/(app)/relatorios/[filial]/page.tsx:196`, `src/app/(app)/itens/page.tsx:298` e `src/app/(app)/itens/historico/page.tsx` (import em `:31`).
- A publication `supabase_realtime` tem `movimentacoes` (`supabase/migrations/0009_realtime.sql:23`), `lancamentos_item` e `anotacoes` (`0018_realtime_v2.sql:18, 27`).
- O conjunto é congelado nos dois sentidos em `supabase/tests/catalogo_policies.sql:476` (`k_realtime`) e `:1057-1103` (9a e 9b). O comentário de `0133_ordem_das_movimentacoes.sql:64` confirma `movimentacoes` publicada.
- Entre as 19, três estão na publication: `movimentacoes`, `lancamentos_item`, `anotacoes`. As outras 16 não têm assinante Realtime.

**Como o Realtime decide quem recebe (doc oficial).**
- Doc Supabase "Postgres Changes" (https://supabase.com/docs/guides/realtime/postgres-changes, consultada pelo Context7 nesta sessão): o Realtime envia `INSERT` e `UPDATE` só a assinante cujo papel lê a linha. `DELETE` é exceção, porque ele não aplica RLS a esse evento.
- A mesma página diz que cada evento é autorizado contra cada assinante: uma mudança com 100 assinantes gera 100 checagens de autorização.
- O próprio código registra a mesma leitura (`assinatura-realtime.ts:24-33`). O filtro de empresa é só redução de ruído; quem decide é a policy de SELECT.

**O que acontece com um assinante conectado quando a policy de `movimentacoes` troca de texto no meio da conexão.**
- A doc diz que a checagem é feita por evento e por assinante. Ela não diz se a avaliação lê a policy no catálogo a cada evento ou guarda uma cópia na conexão. PENDÊNCIA: o comportamento exato com a policy trocada durante a conexão não está documentado. Provar no ensaio (assinar, trocar, inserir, ver se o evento chega). Não afirmo nenhuma das duas hipóteses.
- Nas duas hipóteses o resultado é o mesmo, pela premissa da seção 0. A policy velha e a nova liberam exatamente as mesmas linhas para o mesmo assinante, então o INSERT chega a quem chegava e não chega a quem não chegava.
- Pior caso: o INSERT cai durante os milissegundos do `ALTER POLICY` em `movimentacoes`. A checagem do Realtime lê a tabela e espera o lock (seção 4). O evento atrasa. Ele não se perde, porque a fonte é a replicação lógica e não a leitura.
- Se um evento se perdesse, o fallback é o foco da aba, que refaz o relatório se o dado tem mais de 30 s (`realtime-refresh.tsx:21, 79-85`). A página não depende do WebSocket (`realtime-refresh.tsx:13-14`).

**O que o usuário vê (operador com o relatório ao vivo aberto).**
- Antes: "ao vivo" e os números sobem alguns segundos depois de cada registro.
- Durante cada lote: igual. No pior caso o aviso "atualizado agora" demora um ou dois segundos a mais.
- Depois: igual. Nada que o operador consiga distinguir.

## 2. O VISUALIZADOR

- `ViewerAutoRefresh` é montado em um só lugar: `src/app/r/[empresa]/relatorios/(sessao)/[filial]/page.tsx:22` (import) e `:87` (uso). O arquivo é `src/components/relatorios/viewer-auto-refresh.tsx`. A ficha diz "a cada 60 s": `INTERVALO_REFRESH_MS = 60_000` (`auto-refresh-decisao.ts:34`). Desde a F50 só refresca com a aba visível e coalesce refreshes (`viewer-auto-refresh.tsx:14-19, 69-81`).
- `router.refresh()` refaz o Server Component da página. Ele lê pela porta: `lerPorta(...)` (`page.tsx` da rota, import em `:4`, uso em `:126`).
- `lerPorta` (`src/lib/supabase/publico.ts:248-260`) usa `clientePublico()` (`:32-36`): `supabase-js` puro, chave `anon`, sem sessão. Ele chama a RPC `relatorio_publico_dados` (`publico.ts:254`).
- Essa função é `security definer`, `search_path = ''` e executável só por `anon`: `supabase/migrations/0216_porta_publica_leituras.sql:37-38, 474-479`. Ela lê `relatorios_gerados`, `filiais` e outras como dono (`0216:185-256`).
- Nenhuma policy de `authenticated` está no caminho. O papel da chamada é `anon`, a função roda como dono e dono ignora RLS. Os comentários do módulo explicam por que não se usa o client de sessão (`publico.ts:20-26`).
- `relatorios_gerados` e `filiais` estão entre as 19, mas o visualizador não passa pela policy delas.
- O `statement_timeout` do `anon` é 3 s (`docs/DECISOES.md:11916`), nem 8 s nem o do `authenticated`.
- **Efeito de apagar o piso:** zero. O caminho não toca a policy de SELECT trocada. O lock de tabela da seção 4 vale para qualquer papel, inclusive para a função rodando como dono; então a porta sofre só o atraso de lock (a mesma fila), nunca a mudança de texto da policy.
- **O que o usuário vê (visualizador com aba aberta):** antes, o relatório se atualiza sozinho a cada 60 s. Durante cada lote, no pior caso um refresh demora um ou dois segundos a mais. Depois, igual.

## 3. O ASSISTENTE DE MOVIMENTAÇÃO

**Leituras (todas no servidor, cliente de sessão `authenticated`; o componente de formulário não importa cliente Supabase).**
- `grep` por `createClient|supabase/client` em `src/components/movimentacoes` (sem testes) não achou nada. O formulário recebe tudo por prop (`src/components/movimentacoes/nova-movimentacao-form.tsx:75-82` só importa tipos).
- Server Component `src/app/(app)/movimentacoes/nova/page.tsx:119-175` lê:
  - `filiais` (`src/lib/queries/filiais.ts:55`)
  - `motivos` (`src/lib/queries/motivos.ts:22`)
  - `movimentacoes` (`src/lib/queries/movimentacoes.ts:208`)
  - `kits_modelos` (`src/lib/queries/kits.ts:78`)
  - `tipos_item` (`src/lib/queries/tipos-item.ts:34, 65`)
  - `itens` (`src/lib/queries/itens.ts:116, 129`)
  - `ativos` (`src/lib/queries/ativos.ts:512, 651`, para `?ativo=`, `?ativos=`, `?duplicar=`)
- A action de submissão (`src/lib/actions/movimentacoes.ts`) lê `ativos` (`:292`), `itens` (`:590`), `movimentacoes` (`:663`), `ativos` (`:671`) e `lancamentos_item` (`:691`), e resolve colaboradores por `resolverColaboradoresPorNome` (`:352`; a tabela é `colaboradores`, não rastreada por linha aqui, PENDÊNCIA de fonte).
- Entre as 19 estão: `filiais`, `motivos`, `movimentacoes`, `kits_modelos`, `tipos_item`, `itens`, `ativos`, `lancamentos_item`, `colaboradores`.
- O rascunho do lote fica em `sessionStorage` da aba (`nova-movimentacao-form.tsx:615`) e o `?ativos=` semeia o lote. A troca de policy não mexe nisso.

**A escrita.**
- A action chama `criar_movimentacao_com_itens` (`actions/movimentacoes.ts:375-383`) pelo client de sessão.
- A última definição está em `supabase/migrations/0201_escrita_empresa_movimentacoes.sql:293-301`: **`security invoker`**, `search_path = public`. Nenhuma migration posterior (0202 em diante) a redefine (`grep "create or replace function public.criar_movimentacao_com_itens"` em `supabase/migrations`: 0117:110, 0123:56, 0126:145 e 0201:293 são as definições, a última é a 0201; 0202:202 só a cita em comentário).
- Consequência: a RPC roda como o operador, e cada `select`, `for update` e `insert` dentro dela passa pela RLS do operador, incluindo as policies de SELECT das tabelas da lista acima.

**Uma submissão no meio da troca pode falhar por causa da troca?**
- Pelo texto: não. Antes e depois o operador vê as mesmas linhas (seção 0). Uma transação que lê `ativos` com a policy velha ou nova obtém o mesmo conjunto. Não nasce `42501` por causa da troca.
- O `42501` que a ficha cita (`PLANO-MULTIEMPRESA.md:2609-2612`) é de uma troca de assinatura da RPC com código velho no ar. Esta fase não troca assinatura nem função, só texto de policy.
- Por tempo: a RPC faz `for update` e inserts nas tabelas em lote (até 30 linhas, `0201:304` mostra `k_teto_lote = 30`). Se um `ALTER POLICY` está na fila com `ACCESS EXCLUSIVE`, a RPC espera atrás dele (seção 4). O pior caso são alguns segundos. O limite do `authenticated` é 8 s de `statement_timeout` (`docs/DECISOES.md:11917`). Estourar isso só no caso patológico da seção 4, e o erro seria `57014`, não perda de dado: a RPC é uma transação só, tudo ou nada (`actions/movimentacoes.ts:84-97`).
- PENDÊNCIA: nesta ata não conferi se `traduzErroBanco` mostra mensagem útil para `57014` ou `55P03` ao operador. O lote bipado seguiria no rascunho da aba e o operador poderia reenviar.

**O que o usuário vê (operador com o assistente aberto).**
- Antes: o assistente funciona e o rascunho persiste na aba.
- Durante cada lote: ele continua funcionando. Se a submissão cair na fração de segundo do `ALTER`, o botão fica "registrando" um instante a mais. Só no caso extremo aparece erro de tempo esgotado e o lote não é gravado, mas segue no rascunho.
- Depois: igual. Nenhuma recusa nova.

## 4. O LOCK

**Que lock o `ALTER POLICY` toma.**
- `docs/RUNBOOK-BANCO.md:1820` ("Cada `alter policy` toma ACCESS EXCLUSIVE na tabela até o FIM da transação") e o `apply_migration` do MCP é uma transação só (mesmo trecho; `MEMORY.md`, F63).
- Doc oficial PostgreSQL 17: a página "ALTER POLICY" (https://www.postgresql.org/docs/17/sql-alterpolicy.html) traz só a sintaxe e **não diz** o nível de lock. A página "Explicit Locking" (https://www.postgresql.org/docs/17/explicit-locking.html, §13.3.1) define `ACCESS EXCLUSIVE` como conflitante com todos os modos, inclusive `ACCESS SHARE` (o do `SELECT`), mas não lista `ALTER POLICY` entre os comandos que o tomam. Só lista "muitas formas de ALTER TABLE". PENDÊNCIA: confirmar na fonte do Postgres 17 (`AlterPolicy` em `src/backend/commands/policy.c`) que o lock é o da tabela. Até lá, a fonte é o RUNBOOK da casa, que mediu a F66.
- Por quanto tempo: o `ALTER` só altera catálogo (`pg_policy`), então a execução em si é de milissegundos. O lock fica até o `commit` da migration, e a migration inteira é uma transação. Com `set lock_timeout = '2s'` no topo e `reset lock_timeout` no fim, sem `begin`/`commit` (`RUNBOOK-BANCO.md:1822-1823`, `:458`).

**Com `lock_timeout = '2s'` e uma leitura longa em curso.**
- A leitura longa segura `ACCESS SHARE` na tabela. O `ALTER` pede `ACCESS EXCLUSIVE`, entra na fila e espera até 2 s.
- Se a leitura termina antes, o `ALTER` prossegue.
- Se não termina, o `ALTER` falha com `55P03` (lock_not_available) e a migration inteira aborta. Nada foi aplicado, então o banco fica num repouso válido. O runbook manda registrar, repetir no máximo três vezes em 30 minutos, sem subir o timeout e sem matar sessão (`RUNBOOK-BANCO.md:1823-1824`).
- Não há policy meio trocada. A troca é transacional.

**Quanto uma leitura concorrente pode esperar atrás do `ALTER` na fila.**
- Enquanto o `ALTER` espera, as leituras novas da mesma tabela entram na fila atrás dele, porque o `ACCESS SHARE` novo conflita com o `ACCESS EXCLUSIVE` já enfileirado. Isso é o comportamento da fila de locks do Postgres (a página "Explicit Locking" §13.3.1 diz que `ACCESS EXCLUSIVE` conflita com todos os modos; a ordem da fila é conhecimento geral, sem trecho citado).
- Pior caso de uma leitura: até 2 s (o `lock_timeout` do `ALTER`, depois do qual ele desiste e a fila destrava), mais a duração do `ALTER` (catálogo, milissegundos). Então cerca de 2 s e uma fração.
- **Cuidado do lote, que o enunciado não separava:** a migration tem 3 a 4 `ALTER` na mesma transação, e o lock da primeira tabela só sai no `commit`. Se o segundo `ALTER` esperar seus 2 s, a primeira tabela já está travada para leitores. No pior caso, num lote de 4 tabelas, o primeiro lock fica retido uns (4 − 1) × 2 s = 6 s, mais os milissegundos dos `ALTER`. Isso ainda cabe nos 8 s de `statement_timeout` e de `lock_timeout` do `authenticated` (`docs/DECISOES.md:11917`), por pouco. Um lote de 4 não tem folga para uma quinta espera. Isto é cálculo meu, não medição. PENDÊNCIA: medir no ensaio.
- O `anon` tem `statement_timeout` de 3 s (`DECISOES.md:11916`). Uma chamada da porta (seção 2) que entre na fila e passe de 3 s (o `ALTER` esperando seus 2 s mais a retenção de lote) cai com `57014`. Nesse caso a página do visualizador mostra o `error.tsx`. O próximo tique de 60 s refaz. Vale conferir se os blocos de `relatorios_gerados` e `filiais` ficam em lotes pequenos. PENDÊNCIA: qual lote contém cada uma é decisão da ficha 0249–0253.

**O `statement_timeout` de 8 s do `authenticated`.**
- Valor no catálogo dos dois bancos: `authenticated` 8 s, `authenticator` 8 s com `lock_timeout` 8 s, `anon` 3 s (`docs/DECISOES.md:11916-11917`).
- Papel: o `lock_timeout` de 8 s limita quanto uma leitura espera pelo lock. O `statement_timeout` limita a leitura inteira, espera incluída. Os dois ficam acima do pior caso de um `ALTER` (2 s), com a ressalva do lote acima.

## 5. Resumo por cenário, "o que o usuário vê"

| Cenário | Antes | Durante cada lote | Depois |
|---|---|---|---|
| Realtime (relatório ao vivo) | "ao vivo", números sobem em segundos | igual; no pior caso o "atualizado agora" demora 1 a 2 s a mais | igual |
| Visualizador por senha | relatório se atualiza a cada 60 s | igual; no pior caso um refresh leva 1 a 2 s a mais, e passando de 3 s mostra a tela de erro até o próximo tique | igual |
| Assistente de movimentação | registra o lote; rascunho na aba | igual; no pior caso o botão demora 1 a 2 s a mais; só no caso extremo vem erro de tempo esgotado e o lote segue no rascunho | igual |

## 6. PENDÊNCIAS desta ata

1. Comportamento do Realtime com a policy trocada durante a conexão: não documentado; provar no ensaio.
2. Nível de lock do `ALTER POLICY`: o RUNBOOK da casa afirma `ACCESS EXCLUSIVE`; a doc do PG 17 não o declara; conferir na fonte.
3. Confirmar nas 19 policies que a forma é `piso and recorte` puro (seção 0).
4. Tabela lida por `resolverColaboradoresPorNome` (`actions/movimentacoes.ts:352`).
5. Tradução de `55P03`/`57014` em `traduzErroBanco` para o operador.
6. Retenção do lock em lote de 4 (até ~6 s): medir no ensaio.
7. Distribuição das 19 tabelas pelos 5 lotes e se `relatorios_gerados`/`filiais` (usadas pela porta com `anon`, teto de 3 s) caem em lotes pequenos.
