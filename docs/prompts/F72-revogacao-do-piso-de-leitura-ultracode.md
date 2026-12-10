# F72 — A revogação do piso de leitura

Ordem de serviço da fase **F72** do `PLANO-MULTIEMPRESA.md` (§7). Desde a F66, toda policy de leitura do acervo carrega dois
termos em AND: o piso de julho (`(select public.papel_atual()) is not null`, da `0070`) e o recorte por empresa
(`empresa_id = any (array (select public.empresas_do_membro()))`). O recorte decide e o piso só repete. Esta fase apaga o
piso das 19 policies que ainda o carregam. A partir daí, o que decide a leitura é o recorte sozinho, e o catálogo passa a
afirmar que o piso não volta.

Ela é pequena de propósito. Não introduz nada: apaga um termo redundante. Por isso o plano não tem ponto de não retorno com
prazo de minutos, e a reversão é recolocar o termo.

Esta fase entrega:
- **as 19 policies de SELECT de `public` sem o piso**, em cinco lotes (migrations `0249`–`0253`), com o mesmo nome, o mesmo
  `to authenticated` e o recorte como único termo;
- **o catálogo invertido**: `catalogo_policies.sql` passa a afirmar que nenhuma policy cita `papel_atual()`, e que as 19
  leem exatamente pela forma do recorte;
- **o `isolamento_tenant.sql` como passo nomeado** dentro do `banco-sem-docker`, com trava (decisão 10/12-3);
- **a trava de mesa contra `using (true)`** em migration nova, sem o falso positivo dos comentários da `0070`;
- **a ata da janela**: os três cenários de sessão viva da ficha, medidos e respondidos por escrito;
- **os documentos vivos** sem descrever o piso como parte da leitura, com as frases revogadas na `docs-vivos.test.ts`;
- **a ficha F72B** escrita: os 24 pisos de cargo (`e_admin()`/`pode_escrever()`), com o censo, fora desta fase (10/12-1).

Três condições não se negociam:
- **A troca é inerte, provada antes e depois.** Para toda sessão, o recorte verdadeiro implica o piso não nulo (fato 5). Isso
  é provado três vezes: nos corpos vivos das funções, no CI (o isolamento e os roteiros de cargo) e conta a conta nos dois
  bancos, antes de cada lote (emulado) e depois dele (real). Qualquer divergência, em qualquer conta, para a fase.
- **Nenhuma função muda.** `papel_atual()`, as funções de conjunto, `e_admin()`, `pode_escrever()`,
  `pode_ler_arquivo_termo()` e `versoes_visiveis_desde()` ficam byte a byte. O app continua chamando `papel_atual()` pela RPC.
  Quem recriar uma delas está fora da ordem.
- **Só as 19.** Os pisos de cargo nas 24 policies de escrita e de leitura por cargo, as 8 de Storage, a porta pública e o
  resto do catálogo ficam iguais, com md5 de antes e depois.

**As decisões do Johnny.**

De 10/12/2026, na conversa que gerou esta ordem:
1. **(10/12-1) Só as 19.** A fase é a mínima, como a ficha manda. As 24 policies com o piso de cargo (`e_admin()` ou
   `pode_escrever()` em AND com `empresas_de_admin()` ou `empresas_de_escrita()`) ficam como estão. Esta fase escreve o censo
   delas e a ficha da **F72B**. Descartadas: as 19 mais as 24 numa fase só, e as 24 como regra permanente sem F72B.
2. **(10/12-2) O apply de produção a qualquer hora.** A troca é inerte. O único efeito é o lock de `alter policy`, por
   isso cada lote leva `set lock_timeout = '2s'` e no máximo 3 tentativas em 30 minutos. Sem o lock, o agente para de
   aplicar e deixa o comando. Descartados: só fora do expediente, e o Johnny aplicando em produção.
3. **(10/12-3) O isolamento como passo dentro do `banco-sem-docker`.** O passo "Isolamento entre empresas" roda o
   `isolamento_tenant.sql` antes dos outros roteiros, sem `if:` e sem mecanismo de pular, travado em `ci-passos.test.ts`.
   Ele é obrigatório pelo job, que já é required check. A ficha, que pedia um check separado, é emendada. Descartado: um job
   próprio na proteção da `main` (uns 40 s a mais por push; a F46 já recusou essa forma pelo mesmo custo).

Herdadas, e aplicadas a esta fase por coerência (estão nas suposições do guia):
- **(13/11-1)** "dev sou só eu"; **(13/11-2)** expandir e contrair, zero janela; **(13/11-3)** o #84 travado (as 13
  checagens remedidas no começo e que não podem subir);
- **(01/12-4 a 01/12-6)** a plataforma lê tudo pelos conjuntos, não conta na trava do último administrador, e o nome dela é
  legível por todo membro;
- **(16/11-4)** o seed com duas empresas continua no backlog.

## Estado de partida: os 16 fatos medidos (10/12/2026, ~09:30)

1. **O estado.** `main` em `de0602d7` (merge do PR #121, o fecho da F71), árvore limpa, tag `v1.83.0` publicada,
   `package.json` em `1.83.0`. A última migration é a `0248` (247 arquivos; a `0029` é um gap real). Esta fase começa na
   **`0249`**. Versão **`1.84.0`**. O ledger termina na `0248` nos dois bancos (produção `20261209155800`, ensaio
   `20261209155402`). Há 1 empresa nos dois bancos.
2. **A ficha e as notas.** A ficha F72 está em `PLANO-MULTIEMPRESA.md:2590`, com as notas F66, F69, F69B e F71 dentro dela.
   Três números da ficha estão superados:
   - "16 policies, 15 de `public` + 1 de `storage.objects`" (escrito antes da F56, da F62 e da F67B);
   - "migrations `0171`–`0174`" (hoje a cadeia está na `0248`);
   - "required check nomeado à parte" (trocado pela decisão 10/12-3).
3. **As 19 policies com o piso**, medidas no catálogo vivo dos dois bancos (só `pg_policies`):
   - todas são `SELECT`, `to {authenticated}`, sem `with_check`;
   - o texto normalizado é idêntico nas 19:
     `((( SELECT papel_atual() AS papel_atual) IS NOT NULL) AND (empresa_id = ANY (ARRAY( SELECT empresas_do_membro() AS empresas_do_membro))))`;
   - as tabelas: `anotacoes`, `ativos`, `colaboradores`, `filiais`, `import_prefixos_patrimonio`, `import_termos_categoria`,
     `import_termos_estado`, `itens`, `kits_modelos`, `lancamentos_item`, `membros`, `motivos`, `movimentacoes`,
     `operador_filiais`, `pendencias_item`, `relatorios_gerados`, `termos_gerados`, `tipos_item`, `unidades_apelidos`;
   - os nomes: "leitura operador" em 18 e "pendencias_item leitura operador" em uma;
   - o conjunto é igual a `k_piso_papel` de `catalogo_policies.sql:411`.

   As policies são 62 nos dois bancos (54 em `public`, 8 em `storage`), e 23 são de SELECT em `public`: as 19, mais
   `profiles` (colegas), `eventos_admin`, `import_logs` e `_bkp_relatorios_gerados_f6a` (cargo). O hash do catálogo de
   policies é igual nos dois bancos.
4. **Storage já não tem o piso.** Nenhuma das 8 policies de `storage.objects` cita `papel_atual()`. A leitura de termos chama
   `pode_ler_arquivo_termo(name)`, e as de backup leem por `empresas_de_admin()`. Em `public` e `storage`, só duas funções
   citam `papel_atual` no corpo: `e_admin()` e `pode_escrever()`. A "+1 no SELECT do bucket `termos`" da R-ACC-25 é
   histórica (saiu na F67B).
5. **A equivalência, nos corpos vivos** (produção, `0225`): `papel_atual()` (md5 do corpo `2ae86edc…`) e
   `empresas_do_membro()` (`ad30c2d1…`) filtram do mesmo jeito: `membros.ativo`, `profiles.excluido_em is null`, ou
   `e_plataforma()`. Então, para toda sessão, o recorte verdadeiro implica o piso não nulo.
   - "Tirar da empresa" (`0245:61`) põe `ativo = false` e `encerrado_em`: cai no mesmo filtro.
   - O desativado e o arquivado também.
   - Sem sessão, os dois dão vazio ou nulo.

   Logo, apagar o piso não muda nenhuma linha para ninguém. **Isto é uma medição deste cabeçalho, não uma prova: refaça.**
6. **Os 24 pisos de cargo** (fora, 10/12-1). São `e_admin()` ou `pode_escrever()` em AND com `empresas_de_admin()` ou
   `empresas_de_escrita()`:
   - 2 de SELECT: `eventos_admin / admin le auditoria` e `import_logs / leitura operador`;
   - 10 de INSERT, 7 de UPDATE e 5 de DELETE.

   Um cuidado para o censo: a regex `e_admin\(\)` casa dentro de `empresas_de_admin()`; use fronteira de palavra (`\m`). O
   `_bkp_relatorios_gerados_f6a` lê por `e_dev_na(empresa_legada())` e também fica.
7. **As famílias da F66** (`0175`–`0178`, classe ADITIVA, `alter policy` com `set lock_timeout = '2s'`/`reset`, sem
   `begin`/`commit`). Para as 19:
   - cadastros do acervo: `anotacoes`, `colaboradores`, `itens`, `termos_gerados`;
   - movimento do acervo: `ativos`, `movimentacoes`, `pendencias_item`, `lancamentos_item` (a ordem de lock da `0176`);
   - vocabulário (8): `filiais`, `import_prefixos_patrimonio`, `import_termos_categoria`, `import_termos_estado`,
     `kits_modelos`, `motivos`, `tipos_item`, `unidades_apelidos`;
   - registros e vínculos: `membros`, `operador_filiais`, `relatorios_gerados` (o `import_logs` da `0178` é de cargo).

   A receita do lock está no `RUNBOOK-BANCO.md:1818`.
8. **As travas que falam do piso.**
   - `catalogo_policies.sql`: a 6a afirma que o piso ESTÁ nas 19; a 6b, que as de cargo não afrouxaram para ele; a 6c, que
     toda policy de SELECT está numa lista.
   - `papel_atual` aparece em: `catalogo_policies.sql` 20 vezes, `cargo_por_empresa.sql` 24, `isolamento_tenant.sql` 10,
     `papeis_rls.sql` 7, `plataforma_sem_membership.sql` 7 e `scripts/db/mutacoes.mjs` 31.
   - Do outro lado: `papeis_rls.sql` 4d–4g (o desativado não lê `ativos`, `profiles`, os `.docx` e a view) e
     `plataforma_sem_membership.sql` (a plataforma lê as duas empresas) são o que prova que o recorte sozinho fecha.
9. **`using (true)`.** A `0070:122-135` tem as 13 linhas `alter policy … using (true)` **em comentário** (a reversão de
   julho), e um grep cru dá falso positivo. O filtro de comentário já existe: `semComentariosDaGuarda`, usado por
   `funcoesDefinidas()` em `src/lib/itens/migrations-f38.test.ts:638`. A doutrina do predicado (F59,
   `scripts/db/predicado-policies.mjs`, R1–R3) aceita a forma que sobra (R2: a função dentro de `(select …)`).
10. **O CI.** O `.github/workflows/ci.yml` tem 396 linhas e dois jobs, `verificar` e `banco-sem-docker`, os required checks
    (strict) desde a F46.
    - O `banco-sem-docker` roda todos os roteiros por `scripts/db/rodar-roteiros.sh`, que também aceita um arquivo só (`npm
      run db:test:um`), e depois o injetor.
    - `src/lib/ci-passos.test.ts` tem 9 `describe`; o 9 proíbe `if:` nos passos do injetor.
    - A F46 recusou job próprio pelo custo: 41 s fixos por push (ata de 2026-09-06).
11. **As três sessões vivas da ficha.**
    - **Realtime**: `supabase_realtime` publica `anotacoes`, `lancamentos_item` e `movimentacoes`, as três entre as 19, e
      `src/components/relatorios/realtime-refresh.tsx` assina por empresa.
    - **O visualizador**: o `ViewerAutoRefresh` vive hoje na porta pública (`src/app/r/[empresa]/relatorios/…`), que lê por
      `lerPorta` (`src/lib/supabase/publico.ts`): cliente `anon`, sem sessão, pelas duas funções da porta. Nenhuma policy
      de `authenticated` está no caminho.
    - **O assistente de movimentação**: escreve por `criar_movimentacao_com_itens`, e as leituras dele passam pelas policies
      de SELECT, com o mesmo resultado (fato 5).

    O risco real é o lock: `alter policy` toma ACCESS EXCLUSIVE até o fim da transação.
12. **Os documentos que descrevem o piso como parte da leitura** (por `grep`; remeça):
    - `ARQUITETURA.md:59`, `:86–87` ("o piso é `papel_atual() is not null`… em AND com o piso") e `:114`;
    - `MATRIZ-REGRAS.md` R-ACC-25 (as "13 + 1") e R-ACC-32 (as "20");
    - o `ADR-002` e a spec §3: a medir.

    O `CLAUDE.md` da raiz não cita o piso: "desativado ou tirado não lê nem escreve" continua verdade.
    `scripts/docs/docs-vivos.test.ts` tem `REVOGADAS` (13 frases) e `CITACOES` (17), e a linha 23 já diz: "Para a F72: as
    frases que ela revogar entram em `REVOGADAS`".
13. **A função `papel_atual()` continua viva:** o app a chama pela RPC (`src/lib/auth/acesso.ts`, `rpc.ts`), e `e_admin()` e
    `pode_escrever()` a usam. O `comment on function` dela diz "Só vale pareado numa policy com o termo de empresa".
14. **Os instrumentos da prova.**
    - `scripts/perf/conta-a-conta.mjs` (F66, fases `emulada|real`): conta a conta, só contagem, `transaction_read_only`, o
      bloco termina em `raise exception`, comando validado byte a byte, sabotagem só no ensaio.
    - `scripts/perf/medir-rls.mjs` (F59): o custo das formas com a RLS no plano.
    - `scripts/formas/conferir.mts`, `scripts/smoke/smoke-prod.mjs`, `scripts/perf/medir.mjs`.
    - O `authenticated` tem `statement_timeout` de 8 s.
15. **A linha de base** (RELATORIO-F71):
    - CI: 355 arquivos, 10.662 casos; 87 roteiros, 1.763 asserções; injetor 245/245; `db:types:diff` com 41 relações, 379
      colunas e 133 funções;
    - catálogo: 62 policies; funções de `public` 146 e `security definer` 92 (remeça); advisors 59;
    - as 13 checagens travadas: `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 ·
      detentor_em_estado_sem_dono 1`, as outras 0;
    - o smoke: 117 OK · 1 aviso · 0 falha;
    - o conferidor: 277 pontos, 0 recusadas;
    - a mediana dos p50 logados: 456,0 ms;
    - a cadeia de rollback: o `F71-desfaz.sql` roda antes do `F70C-desfaz.sql` nos roteiros `f62` … `f70c`, mais o
      `f71_rollback.sql`.
16. **As pendências do Johnny** (o cadastro público, as senhas no formato antigo, `VIEW_SESSION_SECRET`, as issues #103 e #84)
    não são desta fase. Elas só entram no relatório como lembrete.

## As frentes, e por que nesta ordem

- **A: o censo, a prova da equivalência e o "antes".** Nada se escreve sem a tabela das 19, a prova de que cada uma é
  inerte e o retrato dos dois bancos.
- **B: as travas, vermelhas antes da troca.**
- **C: o banco**: cinco lotes e um rollback idempotente.
- **D: o CI, os roteiros e o injetor.**
- **E: os documentos**, escritos depois do comportamento congelado.
- **F: o fechamento**: ensaio e produção lote a lote, merge, deploy e tag.

## Prompt (copie o bloco inteiro)

```text
ultracode

# Missão
Executar a fase F72 do `docs/PLANO-MULTIEMPRESA.md` (§7): a revogação do piso de leitura. Ao terminar:
- as 19 policies de SELECT de `public` que hoje carregam `(select public.papel_atual()) is not null` leem SÓ pelo recorte:
  `empresa_id = any (array (select public.empresas_do_membro()))`. Mesmo nome, mesmo `to authenticated`. Elas mudam em cinco
  lotes, nas migrations `0249`–`0253`, aplicadas no ensaio e em produção lote a lote, com a prova conta a conta antes e
  depois de cada lote;
- nenhuma função muda, e nenhuma policy fora das 19 muda (md5 antes e depois, nos dois bancos);
- `catalogo_policies.sql` está invertido: nenhuma policy de `public` ou de `storage` cita `papel_atual()`, e as 19 leem
  exatamente pela forma do recorte;
- `isolamento_tenant.sql` roda num passo nomeado do `banco-sem-docker`, antes dos outros roteiros, travado em
  `ci-passos.test.ts` (10/12-3);
- uma trava de mesa recusa `alter policy … using (true)` em migration acima da `0070`, sem tropeçar nos comentários dela;
- a ata da janela está escrita: os três cenários de sessão viva da ficha, medidos e respondidos;
- os documentos vivos não descrevem o piso como parte da leitura. As frases revogadas estão em `docs-vivos.test.ts`, e a
  emenda F72 está na `MATRIZ`, com `force row level security` reafirmado como proibido;
- a ficha F72 está reescrita com o escopo real, e a ficha F72B (os 24 pisos de cargo) escrita, com o censo (10/12-1).

Uma run, um PR de código e documentação, e um PR só de documentação pós-deploy, com a tag. Versão `1.84.0`, migrations
`0249`–`0253`.

# Contexto

## Leia antes de escrever qualquer coisa
- `docs/PLANO-MULTIEMPRESA.md`:
  - §0, §1, §3 e §4 (as regras comuns);
  - a ficha **F72** (`:2590`) inteira, com as notas F66, F69, F69B e F71;
  - a ficha **F73**, para saber o que NÃO antecipar;
  - o §10.
- Este arquivo, `docs/prompts/F72-revogacao-do-piso-de-leitura-ultracode.md`: o cabeçalho com os **16 fatos medidos** e as
  decisões 10/12-1 a 10/12-3. Este prompt os cita pelo número.
- `CLAUDE.md`, `AGENTS.md` (não se edita), `supabase/CLAUDE.md`, `scripts/db/CLAUDE.md` e `src/lib/auth/CLAUDE.md`.
- `docs/README.md`, com as regras para quem escreve documentação.
- `docs/RUNBOOK-BANCO.md`: o topo (os passos 1 a 8), "O lock: um lote por família" (`:1818`), "A prova conta a conta", o
  Anexo F66 e o Anexo F71.
- `docs/MATRIZ-REGRAS.md`: R-ACC-25, R-ACC-29, R-ACC-32, a doutrina do predicado (R-ACC-63 a R-ACC-72) e a emenda F71.
- `docs/ADR-002-papeis-e-permissoes.md` §13 a §26.
- **Os moldes:**
  - a **F66** (o inverso desta fase): `PLAN-F66.md`, as migrations `0175`–`0178`, `scripts/perf/conta-a-conta.mjs` e o
    `RELATORIO-F66.md`;
  - a **F59**: `scripts/perf/medir-rls.mjs` e `scripts/db/predicado-policies.mjs`;
  - a **F46**: `src/lib/ci-passos.test.ts` e a ata de 2026-09-06 (o job próprio recusado);
  - a **F71**: `supabase/rollback/F71-desfaz.sql`, `supabase/tests/f71_rollback.sql` e `scripts/docs/docs-vivos.test.ts`.
- O código, nesta ordem:
  - as migrations `0070` (o piso e a reversão comentada), `0188` (o piso como cargo mais forte), `0225` (o ramo da
    plataforma no piso e nos conjuntos) e `0245` (tirar da empresa);
  - os roteiros `catalogo_policies.sql`, `isolamento_tenant.sql`, `papeis_rls.sql`, `cargo_por_empresa.sql`,
    `plataforma_sem_membership.sql`, `_asserts.sql` e os `f6*_rollback.sql`/`f7*_rollback.sql`;
  - `scripts/db/{mutacoes.mjs,mutacoes.test.mts,rodar-roteiros.sh,classificar-migration.mjs}` e
    `src/lib/itens/migrations-f38.test.ts` (`semComentariosDaGuarda`, `funcoesDefinidas`);
  - `.github/workflows/ci.yml` e `src/lib/ci-passos.test.ts`;
  - `src/lib/supabase/publico.ts`, `src/components/relatorios/{realtime-refresh,viewer-auto-refresh}.tsx`.

## O diagnóstico: confira cada ponto você mesmo antes de aceitar
São 16 fatos, no cabeçalho. Remeça cada um contra o disco e os dois bancos de hoje antes de agir. Onde a sua medição
contrariar o número escrito, a sua medição ganha, desde que vá para o relatório. Os que mais importam:
- **fato 1**: a `main` está em `v1.83.0`, sem trabalho aberto? Qual é a primeira migration e a versão?
- **fato 3**: as policies com o piso, derivadas do CATÁLOGO dos dois bancos (`pg_policies`, `ilike '%papel_atual%'` em
  `qual` e `with_check`, `public` e `storage`), nunca de lista nem de grep nos arquivos. O texto normalizado de cada uma e o
  hash do catálogo inteiro, pela mesma fórmula nos dois bancos;
- **fato 5**: os corpos VIVOS de `papel_atual()`, `empresas_do_membro()` e `e_plataforma()` nos dois bancos, comparados aos
  arquivos (a memória "corpo vivo diverge do arquivo"). A implicação "recorte ⇒ piso" escrita caso a caso: membro ativo,
  desativado, tirado, arquivado, sem membership, plataforma e sem sessão;
- **fato 8**: cada citação de `papel_atual` nos roteiros e no injetor, classificada entre "depende do piso estar na policy"
  (muda) e "fala da função" (fica);
- **fato 11**: os três cenários, lidos no código;
- **as 13 checagens** nos dois bancos, na primeira hora. Elas viram a linha travada. Só `chave, total`.

## Comandos que já existem: use, não reinvente
- `npm run lint` · `npm run test` · `npm run typecheck` (= `npx tsc --noEmit`) · `npm run build` · `npm run contraste` ·
  `npm run verificar:actions`. Para a checagem rápida: `npx vitest run <arquivos>`.
- `npm run db:lock`, obrigatório no commit de cada migration. `node scripts/db/classificar-migration.mjs` (e `--censo`).
- `npm run db:test`, `npm run db:test:um <roteiro>`, `npm run db:test:mutations` e `npm run db:types:diff` precisam de
  Postgres e rodam no job `banco-sem-docker`. Na mesa, só num Postgres descartável (a F70B à F71 usaram PGlite). O CI é a
  autoridade.
- `node scripts/perf/conta-a-conta.mjs` (gerar, analisar, embrulhar) e `node scripts/perf/medir-rls.mjs`, os dois pelo canal
  MCP e com o diretório de trabalho FORA do repositório.
- `node scripts/perf/medir.mjs` para o tempo por rota, antes e depois do deploy.
- Na Frente F:
  - `node scripts/smoke/smoke-prod.mjs`;
  - `NODE_OPTIONS=--conditions=react-server npx tsx --env-file=.env.local scripts/formas/conferir.mts
    --alvo=ensaio|producao --saida=docs/f72-evidencias/…`;
  - a Parte B: `gh workflow run saude.yml -f alvo=producao -f partes=b`.
- O MCP da Supabase:
  - `list_projects`;
  - `restore_project`, só no ensaio e se ele estiver pausado;
  - `execute_sql`, só leitura, salvo as exceções escritas aqui;
  - `apply_migration`, `list_migrations`, `get_advisors` (segurança e performance) e `get_logs`.
- A documentação oficial atual (regra 6), só se precisar: o comportamento de lock de `ALTER POLICY` no Postgres 17 e a
  checagem de RLS do Supabase Realtime.

Não rode `db:seed`, `db:reset`, `db:types` com `--linked` nem `carga`. Não rode `supabase db push`, `migration repair` nem
`db reset --linked`. Não suba `next dev`/`next start` contra o ensaio nem contra produção.

# Escopo

## Dentro: seis frentes, nesta ordem

### Frente A: o censo, a prova da equivalência e o "antes"
- **Os 16 fatos remedidos**, com o número medido ao lado do escrito.
- **A tabela das 19**: tabela, nome da policy, texto de hoje, texto depois, lote, e se está no Realtime. Ela sai do catálogo
  dos dois bancos, e os dois têm de concordar. Se não concordarem, isso é bloqueio (ver "Bloqueios").
- **A prova da equivalência, em três camadas:**
  - nos corpos vivos (fato 5), caso a caso, escrita no `PLAN-F72.md`;
  - no CI, pelo que já existe: `papeis_rls.sql` 4d–4g, `plataforma_sem_membership.sql` e a direção B de
    `isolamento_tenant.sql`. Confira que cada um exercita o caso que você escreveu;
  - **conta a conta, emulada, nos dois bancos, ANTES de qualquer apply.** Adapte `conta-a-conta.mjs` (decisão 8): para cada
    membership ATIVA, cada membership desativada ou tirada, cada conta da plataforma e cada uma das 19 tabelas, compare no
    mesmo bloco o que a policy de hoje dá com o que o recorte sozinho daria. O esperado é 0 divergência, e 0 linha para quem
    não está ativo, nas duas formas. A sabotagem roda só no ensaio. Saem só contagens.
- **O censo das travas que dependem do piso** (fato 8): cada asserção, roteiro e mutação, com o destino (muda e como, ou
  fica e por quê). Nenhuma asserção é afrouxada: troca-se por uma mais forte, declarada.
- **O censo dos 24 pisos de cargo** (fato 6, para a ficha F72B). Para cada um: a policy, o par e a equivalência esperada.
  Mais as funções que chamam `e_admin()` ou `pode_escrever()` no corpo, e onde o app as chama.
- **O censo das frases vivas** (fato 12), cada ocorrência classificada entre descrição de hoje (vai mudar) e citação
  histórica (fica, contada).
- **A ata da janela** (a ficha manda escrever): os três cenários do fato 11, cada um com o caminho de leitura medido no
  código e o efeito da troca. Mais o lock (quanto uma leitura concorrente pode esperar por lote) e a decisão 10/12-2.
- **O "antes" dos dois bancos, só leitura:**
  - o hash do catálogo de policies e o texto das 19;
  - o md5 dos corpos das funções de `public`;
  - as 13 checagens (só `chave, total`);
  - os advisors por nível e nome;
  - o ledger.
- **O custo**: as 19 leituras com e sem o piso pelo `medir-rls.mjs`, no ensaio (e em produção, só leitura, se o canal
  existir, como na F59). Antes, o tempo por rota pelo `medir.mjs`, com a régua da F71 escrita ANTES de medir.
- `docs/PLAN-F72.md` com tudo isso, as treze decisões e a ordem das migrations e do rollback, **antes do primeiro commit que
  toca `supabase/`, `src/`, `scripts/` ou `.github/`**.

### Frente B: as travas, vermelhas
Cada uma vermelha contra a `main` de hoje (ou contra uma sabotagem, quando a de hoje já passa), com a saída real em
`docs/f72-evidencias/B-travas/`:
- **O catálogo invertido** (decisão 5): nenhuma policy cita `papel_atual()`, e as 19 têm exatamente a forma do recorte.
  Vermelha hoje, nas 19.
- **`using (true)`** (decisão 6): nenhuma migration acima da `0070` faz `alter policy … using (true)` fora de comentário.
  Passa hoje; a prova é uma sabotagem (uma migration temporária com o comando, e o comentário da `0070` não acusando).
- **O passo do isolamento** (10/12-3, decisão 7): `ci-passos.test.ts` exige o passo nomeado no `banco-sem-docker`, antes dos
  outros roteiros e do injetor, rodando o `isolamento_tenant.sql`, sem `if:` e sem `continue-on-error`. Vermelha hoje.
- **As frases revogadas** (decisão 10): `docs-vivos.test.ts` com as frases novas em `REVOGADAS`. Vermelha hoje nos documentos
  vivos que descrevem o piso.
- **O rollback** (decisão 4): `f72_rollback.sql` exige que o `F72-desfaz.sql` devolva o catálogo à impressão de antes da
  `0249`, a partir de QUALQUER estado intermediário. Vermelho até o arquivo existir.

### Frente C: o banco (migrations `0249`–`0253`)
- Um lote por migration (decisão 1). Cada uma:
  - só `alter policy "<nome>" on public.<tabela> using (empresa_id = any (array (select public.empresas_do_membro())));`
    para as policies do lote, nada mais;
  - `set lock_timeout = '2s';` no topo e `reset lock_timeout;` no fim, sem `begin`/`commit` (o molde da `0176`);
  - o cabeçalho de classe validado pelo classificador (decisão 3); o porquê, a equivalência e a reversão no cabeçalho; a
    VERIFICAÇÃO PÓS-APPLY no rodapé (só catálogo: as policies do lote na forma nova, o resto igual);
  - `npm run db:lock` no mesmo commit.
- `supabase/rollback/F72-desfaz.sql`: recoloca o piso nas 19, com o texto de hoje. Ele é idempotente (vale a partir de
  qualquer número de lotes aplicados), vai na ordem inversa dos lotes e leva o mesmo `lock_timeout`.
- Nenhuma função criada, recriada ou derrubada. Nenhum `comment on function`, salvo se a decisão 13 o justificar por escrito.
  Nenhuma policy fora das 19. Nenhuma linha.
- `database.ts` não muda (policy não entra nos tipos): o `db:types:diff` prova isso.

### Frente D: o CI, os roteiros, o rollback e o injetor
- **O passo** (10/12-3): "Isolamento entre empresas", no `banco-sem-docker`, depois de aplicar a cadeia e antes de "Rodar os
  roteiros de teste SQL". O comando: `bash scripts/db/rodar-roteiros.sh supabase/tests/isolamento_tenant.sql`. O passo
  completo continua rodando todos, este incluído. Não crie mecanismo de pular: uma flag que tire o roteiro do passo completo
  é um jeito de deixar o portão verde sem rodar. Meça o custo da dupla execução e registre.
- **`catalogo_policies.sql`**: a decisão 5, com 6b e 6c mantidas, e a lista do recorte conferida por IGUALDADE de texto (o
  molde da 6a-ter), não por `ilike`.
- **Os roteiros do censo** que dependem do piso estar na policy, cada mudança declarada: `cargo_por_empresa.sql`,
  `isolamento_tenant.sql` (comentários e asserções que dizem "pelo piso") e os rollbacks.
- **A cadeia de rollback**: `f72_rollback.sql` novo. O `F72-desfaz.sql` entra antes do `F71-desfaz.sql` em cada roteiro de
  rollback da cadeia (`f62` … `f71`), e os rollbacks da F62 à F71 são medidos com a F72 no lugar.
- **O injetor** (decisão 9): as mutações novas, o destino de cada mutação que dependia do piso (reescrita, com o porquê) e o
  teto `245 → N` exato.
- **A trava de `using (true)`** e o **`ci-passos.test.ts`**, da Frente B, verdes.

### Frente E: os documentos
1. **A `MATRIZ-REGRAS.md`**: a emenda F72, com o próximo número `R-ACC` medido. Ela fixa:
   - a leitura do acervo é o recorte por empresa, sozinho. A R-ACC-25 e a R-ACC-32 ficam emendadas: o "desativado não lê"
     continua valendo, agora pelo recorte (`membros.ativo` em `empresas_do_membro()`), com as asserções que provam isso;
   - o piso não volta a policy nenhuma, com a trava;
   - **`force row level security` continua proibido**, com o `42P17` esperado ao lado. A lista das tabelas escritas por
     `security definer` sai do catálogo (a asserção 4-bis), não de uma lista escrita à mão;
   - nenhuma migration nova escreve `using (true)`;
   - o isolamento é um passo nomeado do job obrigatório.
2. **A `ARQUITETURA.md`** §4 (`:59`, `:86–87`, `:114`, pelo censo): a leitura é o recorte. O `papel_atual()` continua como
   função do app e o piso de cargo de `e_admin()`/`pode_escrever()`, com destino F72B. Se a linha do §10 sobre "quero mudar
   quem lê" existir, ela aponta para as policies e o catálogo.
3. **O `ADR-002`** e a **spec §3**, só onde o censo achar uma descrição do piso como termo da leitura.
4. **Os aninhados**: `supabase/CLAUDE.md` e `src/lib/auth/CLAUDE.md`, se descreverem o piso.
5. **`docs-vivos.test.ts`**: as frases revogadas com o porquê e as migrations `0249`–`0253`, e as citações históricas em
   `CITACOES`, contadas.
6. **O `RUNBOOK-BANCO.md`**: o Anexo F72 (os lotes, o lock, a prova conta a conta antes e depois de cada lote, a ordem de
   apply, o rollback e a posição dele na cadeia).
7. **O `PLANO-MULTIEMPRESA.md`**:
   - a ficha F72 reescrita, com o escopo real, as decisões 10/12-1 a 10/12-3 e as divergências medidas (o número de
     policies, o Storage, as migrations e o check). O ✅ vai com a versão no título, depois do fecho;
   - **a ficha F72B** (os 24 pisos de cargo), entre a F72 e a F73, com o censo da Frente A, a equivalência a provar, o que
     entra e o que não entra, e as perguntas para o Johnny. Esta fase não a executa;
   - as notas para a F73, se houver;
   - a linha do §11.
8. **Os índices** (`docs/README.md` e `docs/prompts/README.md`) e a **ata** em `docs/DECISOES.md`: as decisões 10/12-1 a
   10/12-3, a ata da janela e as treze decisões da fase. O índice gerado (`docs/DECISOES-INDICE.md`) é regenerado pelo
   script, nunca à mão.

### Frente F: o fechamento, nesta ordem
1. `1.84.0` no `package.json`; uma entrada no `CHANGELOG.md`; e uma no topo de `src/lib/versoes/registry.ts`, em LINGUAGEM DE
   OPERADOR, sem nome de cliente. A fase é invisível: duas frases honestas sobre o efeito real (decisão 12), nunca "nada
   mudou para você".
2. A revisão adversarial de "Como trabalhar", e as correções que ela pedir.
3. **O SHA de código congelado**: o último commit do PR que toca `src/**`, `scripts/**`, `supabase/**` ou `.github/**`,
   gravado no `PLAN-F72.md`. Depois dele, nesse PR, só `docs/**`, os aninhados e `CHANGELOG.md`.
4. O CI do PR verde sobre esse SHA (`verificar` e `banco-sem-docker`, com o passo novo), com os roteiros, o injetor e o
   `db:types:diff`.
5. **No ENSAIO, lote a lote**, pelo `apply_migration` do MCP, com o `name` certo e o texto EXATO do arquivo (md5 contra o
   arquivo). Logo antes do primeiro, refaça o "antes". Depois de cada lote:
   - as policies do lote na forma nova, o resto do catálogo e os corpos das funções byte a byte;
   - a prova conta a conta **real** (a policy nova × o que a de antes daria), com 0 divergência;
   - a sabotagem do instrumento, uma vez, no primeiro lote.

   Depois do último: o `notify pgrst`, os advisors, as 13 checagens iguais e o conferidor com 0 recusadas. Divergiu? Rode o
   `F72-desfaz.sql` no ensaio, ache a causa raiz e refaça o ciclo com a correção em migration NOVA.
6. **Em PRODUÇÃO, lote a lote** (10/12-2: a qualquer hora), dentro de 24 h do commit das migrations, com as mesmas provas
   de catálogo e a conta a conta real depois de cada lote. Sem o lock depois de 3 tentativas em 30 minutos: pare (ver
   "Bloqueios"). Depois do último lote:
   - as 13 checagens iguais;
   - `node scripts/smoke/smoke-prod.mjs` a partir da branch: o app no ar ainda é o `1.83.0`, então isso prova o código velho
     contra o banco novo, que era o medo da ficha;
   - o conferidor contra PRODUÇÃO, com 0 recusadas;
   - os advisors e a paridade ensaio × produção do catálogo.

   Nenhuma função de escrita roda em produção. Algo reprovou? `F72-desfaz.sql` imediato, antes do diagnóstico, sem merge,
   com o registro no topo do relatório.
7. A ata e o `docs/RELATORIO-F72.md` com o que já dá para escrever. O PR sai do rascunho, e o merge acontece com os dois
   checks verdes.
8. **O deploy e a conferência, só leitura**: `/api/saude` com `1.84.0` e o commit do merge; o smoke com 0 falha; o tempo por
   rota (`medir.mjs`), depois × antes, dentro da régua.
9. **A Parte B** do `saude.yml`, disparada à mão: a deriva sem pendente (a `0253` como a mais nova) e as 13 checagens nos
   números travados. Número maior ou achado novo é bloqueio.
10. Um PR SÓ de documentação, com a evidência pós-deploy e o fecho do relatório. A tag anotada `v1.84.0` vai no merge dele, o
    commit final da fase, e é publicada.

## Fora: não toque
- **Das outras fases:**
  - **F72B**: os 24 pisos de cargo (`e_admin()`, `pode_escrever()`), nas policies de escrita e nas de leitura por cargo
    (`eventos_admin`, `import_logs`). Esta fase só os censa e escreve a ficha;
  - **F73**: o piloto, a segunda empresa real, as telas sem sessão, o cadastro público (é do Johnny), a retenção, a
    restauração por tenant e o seed com duas empresas (16/11-4).
- **O que esta ordem não autoriza:**
  - criar, recriar ou derrubar função, inclusive `papel_atual()`, as cinco de conjunto (`empresas_do_membro`,
    `empresas_de_escrita`, `empresas_de_admin`, `unidades_de_escrita`, `papel_na_empresa`), `e_admin()`, `pode_escrever()`,
    `pode_ler_arquivo_termo()`, `perfis_de_colegas()` e `versoes_visiveis_desde()`;
  - mexer em policy fora das 19: as de escrita, `profiles`, `_bkp_relatorios_gerados_f6a`, as 8 de Storage;
  - a porta pública e as duas funções de `anon`;
  - mudar código de `src/` que roda no app (o app não muda de comportamento). Em `src/`, só o registry, os testes e o
    módulo de filtro de comentário que a decisão 6 extrair;
  - a proteção da `main` (os required checks continuam `verificar` e `banco-sem-docker`); em `.github/workflows/**`, só o
    passo novo do `ci.yml`;
  - `update` ou backfill em banco vivo; editar migration aplicada; `cascade`; DDL dinâmica;
  - consertar os dados do #84, ou subir a linha de base do alarme ou do smoke (13/11-3);
  - afrouxar o classificador, a guarda de topo, a doutrina do predicado, os catálogos das F48 a F71, a trava 8 ou R-ACC-95,
    ou pôr exceção nominal sem motivo e sem contagem;
  - reescrever documento datado: relatórios, `PLAN-F*`, ordens em `docs/prompts/`, o conteúdo existente de `DECISOES.md` e
    as entradas antigas do `registry.ts`;
  - dependência nova, `.env*`, `scratchpad/`, `Claude outputs/`, os PRs do dependabot, o Gerenciador de Credenciais do
    Windows e a Vercel.

# Critérios de aceitação
1. `npm run lint`, `npm run test`, `npm run typecheck` e `npm run build` limpos. `npm run contraste` e `npm run
   verificar:actions` verdes. No CI, `banco-sem-docker` verde com o passo "Isolamento entre empresas", todos os roteiros, o
   injetor e o `db:types:diff` sem mudança de tipos.
2. `docs/PLAN-F72.md` existe antes do primeiro commit que toca `supabase/`, `src/`, `scripts/` ou `.github/`, com:
   - os 16 fatos remedidos;
   - a tabela das 19, derivada do catálogo dos dois bancos;
   - a prova da equivalência caso a caso;
   - os censos das travas, dos 24 pisos de cargo e das frases vivas;
   - a ata da janela;
   - as treze decisões;
   - a ordem das migrations e a de rollback.
3. A prova conta a conta EMULADA rodou nos dois bancos antes do primeiro apply, com 0 divergência. A sabotagem acusou no
   ensaio. Saíram só contagens.
4. As `0249`–`0253` são as únicas migrations: uma por lote, só `alter policy` das 19, classe validada, `lock_timeout` de 2 s,
   rollback no rodapé, `db:lock` no mesmo commit.
5. Nos dois bancos, depois do último lote:
   - nenhuma policy de `public` ou de `storage` cita `papel_atual`, conferido pelo CATÁLOGO, não por grep;
   - as 19 têm exatamente a forma do recorte;
   - as outras 43 policies e todos os corpos de função estão byte a byte iguais ao "antes";
   - a conta a conta REAL deu 0 divergência depois de CADA lote.
6. `catalogo_policies.sql` está invertido e verde no CI, e a sabotagem do piso de volta o derruba.
7. O passo "Isolamento entre empresas" existe no `banco-sem-docker`, antes dos outros roteiros, travado em
   `ci-passos.test.ts`, sem `if:` e sem mecanismo de pular. A proteção da `main` não mudou.
8. A trava de `using (true)` está verde, recusa a sabotagem e não acusa os comentários da `0070`.
9. O rollback está em `supabase/rollback/F72-desfaz.sql`: idempotente, ensaiado no CI a partir do estado final e de um
   estado intermediário, e na posição certa da cadeia, com os rollbacks da F62 à F71 medidos com a F72 no lugar.
10. O injetor tem as mutações novas, cada uma detectada pelo cenário nomeado, as que dependiam do piso com o destino
    declarado, e o teto no número exato.
11. Para a WAP nada mudou: o smoke com 0 falha antes do merge (o app velho contra o banco novo) e depois do deploy; o
    conferidor com 0 recusadas; as 13 checagens nos números travados; o tempo por rota dentro da régua.
12. Os documentos vivos não descrevem o piso como termo da leitura (`docs-vivos.test.ts` verde, com as frases novas e as
    citações contadas). A emenda F72 da `MATRIZ`, o Anexo F72 do `RUNBOOK`, a ficha F72 reescrita e a ficha F72B escrita.
13. A ata da janela e as decisões estão em `DECISOES.md`, e o índice gerado foi regenerado.
14. `package.json` em `1.84.0`, e `CHANGELOG.md` e `registry.ts` com entrada. A tag anotada `v1.84.0` foi publicada no merge
    do PR de documentação; se não foi, o motivo e o comando estão no topo do relatório.
15. As sabotagens A a G estão com saída real em `docs/f72-evidencias/`.
16. Nenhum dado real (nome, e-mail, id, patrimônio, texto de linha, a `amostra` das checagens) em migration, teste, roteiro,
    evidência ou log. Ninguém abriu o `.env.local`.
17. `docs/RELATORIO-F72.md` segue o padrão da F45 à F71, com o roteiro do Johnny no topo, a tabela de tempo, o estado de
    repouso e a seção "o que este relatório NÃO prova".

# Verificação: rode de verdade
Depois de cada etapa, rode só a checagem rápida da área que mudou: `npx vitest run <os testes dos arquivos tocados>`, `npm
run typecheck` e `npm run lint`. Na mesa, com o Postgres descartável, rode os roteiros tocados com `npm run db:test:um`. A
suíte completa (`npm run test`, perto de 10,7 mil casos) e o `npm run build` rodam uma vez, antes de congelar o SHA, e de
novo só se o código mudar depois disso. Tudo o que é SQL passa pelo `banco-sem-docker` do PR, e cada push custa CI numa
cota apertada: agrupe os pushes. Se algo falhar, corrija a causa raiz.

**O isolamento entre os lotes** (a ficha manda): na mesa, aplique a cadeia até cada lote (`0249`, `0250`, … `0253`) e rode
`isolamento_tenant.sql`, `papeis_rls.sql` e `plataforma_sem_membership.sql` em cada parada, com a saída real. No CI, a cadeia
inteira. O catálogo invertido vale só para o estado final; nas paradas intermediárias ele fica de fora, e isso vai escrito.

Os testes são o contrato do comportamento: não os desative, pule nem edite para passar. Em particular, não faça nada disto:
- tirar o piso da lista do catálogo sem a asserção invertida no lugar;
- afrouxar uma asserção de `papeis_rls.sql`, `cargo_por_empresa.sql` ou `isolamento_tenant.sql` em vez de trocá-la por uma
  mais forte;
- apagar uma mutação que deixou de se aplicar em vez de reescrevê-la para o estado novo;
- pôr uma frase revogada em `CITACOES` quando ela descreve o sistema de hoje;
- trocar detecção por `skip`;
- mudar uma asserção existente sem declarar no relatório.

Se um teste estiver errado de fato, registre em `DECISOES.md` e explique no relatório. Se a falha persistir depois de umas 3
tentativas, mude de abordagem e registre a troca.

A ordem dos portões:
1. A conta a conta emulada limpa nos dois bancos, as travas e o CI verdes liberam o ensaio.
2. O ensaio com os cinco lotes, a conta a conta real limpa a cada um e o conferidor liberam produção.
3. Produção com os cinco lotes, a conta a conta real, o smoke da branch e o conferidor limpos liberam o merge.
4. O deploy com o smoke e o tempo por rota na régua libera a Parte B.
5. A Parte B limpa libera o fechamento.

Provas obrigatórias, cada uma com a saída real em `docs/f72-evidencias/`:
- **Sabotagem A, o piso de volta.** O piso reposto numa das 19 (numa transação desfeita, na mesa): o catálogo acusa.
- **Sabotagem B, o recorte aberto.** Uma das 19 com `using (true)`: o catálogo acusa (forma diferente), e o
  `isolamento_tenant.sql` acusa a leitura cruzada. Uma migration temporária com `alter policy … using (true)`: a trava de
  mesa acusa. O comentário da `0070`: não acusa.
- **Sabotagem C, o passo pulado.** O passo do isolamento com `if:`, com `continue-on-error` e depois do passo completo:
  `ci-passos.test.ts` acusa os três.
- **Sabotagem D, o instrumento.** A conta a conta com uma comparação invertida, só no ensaio: devolve divergência maior que
  zero.
- **Sabotagem E, o desativado.** Na mesa, uma membership desativada e uma tirada, sem o piso: as duas leem 0 linha em cada
  uma das 19 (é o 4d–4g de `papeis_rls.sql`, com o estado novo).
- **Sabotagem F, a frase velha.** A frase revogada reposta na `ARQUITETURA.md`: `docs-vivos.test.ts` acusa.
- **Sabotagem G, o rollback.** O `F72-desfaz.sql` a partir do estado final e a partir de dois lotes aplicados devolve o
  catálogo à impressão de antes da `0249`. Os rollbacks da F62 à F71, com a saída real.
- **A contagem final**, antes × depois:
  - testes (arquivos e casos), roteiros e asserções do CI;
  - mutações e teto;
  - as policies por esquema e comando, as que citam `papel_atual` (19 → 0) e o hash do catálogo;
  - as funções e os `security definer` de `public` (iguais);
  - os advisors por nível e nome;
  - as frases revogadas por documento vivo (descrição × citação);
  - as 13 checagens;
  - a conta a conta (contas, tabelas, divergências) por lote e por banco;
  - o conferidor (pontos, linhas, recusadas) no ensaio e em produção;
  - o custo das 19 leituras (`medir-rls`) e o tempo por rota;
  - o custo do passo novo no CI;
  - o `npm run build` colado por inteiro.

# Autonomia e decisões
Você está rodando sozinho: ninguém vai responder perguntas nem aprovar nada até o fim, então decida e siga. Para decidir,
use nesta ordem:
1. uma medição sua contra o disco, os bancos de hoje e a documentação oficial;
2. as decisões do Johnny abaixo;
3. a ficha da F72 e as notas dela, menos as divergências que esta ordem declara;
4. este prompt, no que ele detalha;
5. as convenções do repositório (`CLAUDE.md`, `AGENTS.md`, `docs/README.md`, `RUNBOOK-BANCO.md`, a MATRIZ, o ADR-002, o
   código existente, os moldes da F66 e da F59);
6. a opção mais simples e reversível.

Registre cada decisão não óbvia em `docs/DECISOES.md`, com data, contexto, escolha e motivo.

Uma mensagem sem chamada de ferramenta encerra o turno, e a run para ali. Então não encerre o turno com um resumo que
anuncia o próximo passo em vez de dá-lo, com uma oferta de continuar se eu quiser, com uma lista de decisões para mim
quando nenhuma delas trava o resto, nem porque o turno ficou longo ou uma etapa terminou. Notas de andamento são bem-vindas,
junto com a próxima chamada de ferramenta. Pare quando o trabalho estiver pronto e verificado, ou quando nada mais puder
andar sem mim, e aí diga exatamente o que falta.

**As decisões do Johnny:**
- **10/12-1, o escopo**: só as 19 policies de leitura com o piso `papel_atual()`. Os 24 pisos de cargo ficam, com o censo e
  a ficha F72B escritos nesta fase.
- **10/12-2, o horário**: o apply de produção a qualquer hora, com `lock_timeout` de 2 s e no máximo 3 tentativas em 30
  minutos por lote. Sem o lock, pare de aplicar e deixe o comando.
- **10/12-3, o CI**: o isolamento como passo nomeado dentro do `banco-sem-docker`, antes dos outros roteiros, travado em
  `ci-passos.test.ts`; a ficha é emendada; a proteção da `main` não muda.
- **Herdadas, aplicadas aqui**: 13/11-1, 13/11-2 e 13/11-3; 01/12-4 a 01/12-6; 16/11-4.

**As treze decisões que esta fase precisa tomar por escrito:**
1. **Os lotes.** A composição, a ordem e o porquê. A proposta, a partir das famílias da F66 (fato 7) e do "3 a 4 por lote"
   da ficha, indo do menos lido ao mais quente:
   - `0249`: vocabulário do import (`import_prefixos_patrimonio`, `import_termos_categoria`, `import_termos_estado`,
     `unidades_apelidos`);
   - `0250`: vocabulário do cadastro (`filiais`, `kits_modelos`, `motivos`, `tipos_item`);
   - `0251`: registros e vínculos (`membros`, `operador_filiais`, `relatorios_gerados`);
   - `0252`: cadastros do acervo (`anotacoes`, `colaboradores`, `itens`, `termos_gerados`);
   - `0253`: movimento do acervo (`ativos`, `movimentacoes`, `pendencias_item`, `lancamentos_item`), na ordem de lock da
     `0176`.

   Entre dois lotes, o banco fica num repouso válido: umas policies com o piso e outras sem, inerte (fato 5). Escreva isso.
2. **A forma final.** Exatamente `empresa_id = any (array (select public.empresas_do_membro()))`, `to authenticated`, o nome
   mantido. Confira contra `predicado-policies.mjs` (R1–R3) e contra o texto normalizado que o catálogo vai devolver.
3. **A classe das migrations.** A proposta é ADITIVA, no molde da `0175`–`0178` (nenhuma tupla reescrita, nada derrubado).
   Quem decide é o classificador, sem afrouxar. Escreva o que ele disse.
4. **O rollback.** Um `F72-desfaz.sql` só, idempotente, que recoloca o piso nas 19 com o texto de hoje, na ordem inversa dos
   lotes, com `lock_timeout`. A posição dele na cadeia: antes do `F71-desfaz.sql`. O `f72_rollback.sql` prova a volta a
   partir do estado final e de um estado intermediário.
5. **A inversão do catálogo.**
   - O destino de `k_piso_papel`: a proposta é renomeá-la para o que ela passa a ser (as tabelas que leem pelo recorte do
     membro) e conferir a forma por igualdade de texto, como a 6a-ter.
   - A 6a passa a afirmar que nenhuma policy de `public` ou de `storage` cita `papel_atual`.
   - A 6b e a 6c ficam, com as listas atualizadas.
   - O comentário de cabeçalho do bloco "O PISO DE LEITURA CONGELADO" vira história datada, sem apagar o porquê de julho.
6. **A trava de `using (true)`.** Onde ela mora: a proposta é um teste de mesa sobre `supabase/migrations/`, reusando o filtro
   de comentário de `semComentariosDaGuarda`, extraído para um módulo se precisar (um teste não importa de outro teste). O
   universo: toda migration acima da `0070`, inclusive as futuras. As variantes que ela pega (caixa, espaços, `create policy …
   using (true)`). As exceções: a medição decide. Se uma migration antiga e já substituída tiver a forma, ela entra contada,
   com motivo.
7. **O passo do CI** (10/12-3). O nome exato, a posição, o comando e o custo medido da dupla execução. As asserções novas de
   `ci-passos.test.ts`: o passo existe no job certo, vem antes do passo completo e do injetor, roda o roteiro certo, sem `if:`
   e sem `continue-on-error`, e o passo completo não exclui o roteiro.
8. **A prova conta a conta.** Como `conta-a-conta.mjs` ganha o modo desta fase sem perder o modelo fechado (o validador byte a
   byte, a sabotagem só no ensaio):
   - emulada: a policy de hoje × o recorte sozinho, no mesmo bloco;
   - real: a policy nova × o que a de antes daria.

   O universo: as memberships ativas, as desativadas e as tiradas, e as contas da plataforma. As tabelas saem do catálogo, e
   as corridas são contadas à parte. O teste de mesa do instrumento acompanha.
9. **O injetor.**
   - As mutações novas. As candidatas: o piso de volta numa policy, e o recorte trocado por `true` numa policy.
   - O destino de cada mutação que dependia do piso existir (o fato 8 conta 31 citações): reescrita para o estado novo, ou o
     porquê de sair.
   - O teto exato.
10. **As frases revogadas.** Quais entram em `REVOGADAS`, com o porquê e as migrations. Os candidatos: "em AND com o piso", o
    piso `papel_atual()` como termo das policies de leitura, as "13 + 1" e as "20" policies com o piso. Quais viram `CITACOES`
    contadas, e por quê. A normalização é a que a trava já usa.
11. **A ficha F72B.** O censo dos 24, a equivalência a provar (`e_admin()` ⇐ `empresas_de_admin()`, `pode_escrever()` ⇐
    `empresas_de_escrita()`), as funções e o app que usam `e_admin()`/`pode_escrever()`, o que entra, o que não entra e as
    perguntas para o Johnny.
12. **A versão e o texto do registry.** Duas frases honestas, em linguagem de operador, sobre o efeito real (cada pessoa
    continua vendo exatamente o que via, pela regra da empresa), sem vocabulário de desenvolvedor, sem nome de cliente e
    nunca "nada mudou".
13. **O comentário de `papel_atual()`.** Ele diz "Só vale pareado numa policy". Depois da F72, ela só vale dentro de
    `e_admin()`/`pode_escrever()` e no app. A decisão: deixar como está, com a nota na MATRIZ, ou atualizar só o `comment on
    function` (sem recriar a função; o corpo e o md5 não mudam) numa das migrations. Escreva qual e por quê.

**Bloqueios reais, e o que fazer em cada um.** Se a mesma falha voltar depois de umas 3 tentativas, mude de abordagem e
registre.
- **A `main` não está em `v1.83.0`**, ou há trabalho de outra fase sem commit na árvore. Não comece a Frente C. Entregue só
  o `PLAN-F72.md` com o censo e ponha no topo do relatório o que achou.
- **O catálogo dos dois bancos não bate com o fato 3**: outra policy com o piso, uma das 19 com forma diferente, ou os dois
  bancos discordando. Derive a lista da sua medição. Uma policy com forma diferente fica fora da fase, com o motivo no
  `PLAN-F72.md` e uma linha na ficha F72B.
- **A equivalência não se sustenta**: um caso do fato 5 em que o recorte passa e o piso não, ou a conta a conta emulada com
  divergência maior que zero. Pare a Frente C. Nada vai a banco vivo. O caso, só com contagens, vai no topo do relatório e na
  ficha.
- **O ensaio pausou, ou o MCP não alcança um dos bancos.** Tente o `restore_project` no ensaio, se a ferramenta existir, e
  espere `ACTIVE_HEALTHY`. Não procure token, não leia o Gerenciador de Credenciais e não abra o `.env.local`. Sem ensaio,
  nada vai a produção: entregue tudo o que não depende de banco vivo, com o PR ABERTO e SEM merge, e o caminho B no topo do
  relatório (as migrations, as provas e o rollback).
- **O lock não veio** (10/12-2): tente de novo, no máximo três vezes em 30 minutos. Não suba o timeout nem mate sessões.
  Depois da terceira, pare de aplicar. Os lotes já aplicados ficam, porque o repouso é válido e inerte (decisão 1), e os
  seguintes não sobem. O PR fica aberto sem merge, com o comando de cada lote que falta no topo do relatório.
- **A conta a conta real dá divergência depois de um lote**, em qualquer banco: rode o `F72-desfaz.sql` naquele banco
  imediatamente, antes do diagnóstico (ele é idempotente). Depois, a causa raiz, o registro no topo e nada de merge.
- **O smoke ou o tempo por rota reprovam.** Antes do merge: `F72-desfaz.sql` em produção, sem merge. Depois do deploy: o
  revert do PR e o deploy primeiro, e depois o `F72-desfaz.sql`. Registre a medição e corrija por PR novo. Não suba a régua.
- **Os números das checagens mudaram** depois da linha travada. Se foi a fase, rollback e bloqueio no topo. Se não foi (o
  dado de produção andou sozinho), registre os números (só número), não conserte nada e declare em "o que este relatório NÃO
  prova".
- **Como se aplica um rollback num banco vivo.** Pelo `execute_sql` do MCP, com o conteúdo EXATO de
  `supabase/rollback/F72-desfaz.sql` que o CI ensaiou. Se o classificador barrar, não reformule: o comando exato vai no topo
  do relatório.
- **Advisor de segurança novo** depois de um lote, não declarado. Se cita uma das 19, rollback antes do diagnóstico. Se não
  cita, é lint novo da Supabase: registre e siga.
- **A sonda de deriva abre alarme** porque as migrations ficaram mais de 24 h no repositório sem apply: registre. O alarme
  fecha sozinho na Parte B seguinte ao apply.
- **Cota de Actions esgotada ou CI fora do ar:** contorne se for seguro; senão, entregue o resto e registre a pendência.
  Nenhuma migration toca banco real sem o CI tê-la rodado.
- **Recusa do classificador de segurança** em qualquer ação (um apply, a conta a conta com claims, o merge, o push da tag, o
  disparo de workflow, o rollback): registre, não repita, não reformule, siga no que não depende dela e ponha o comando no
  topo do relatório.

Uma medição sua que contrarie este prompt ou a ficha ganha da frase escrita, desde que esteja no relatório. Declare também o
que este prompt muda na ficha:
- 19 policies, e não 16, e nenhuma de Storage;
- as migrations `0249`–`0253`, e não `0171`–`0174`;
- o isolamento como passo do job obrigatório, e não como check à parte (10/12-3);
- a ficha F72B (10/12-1);
- a conta a conta como prova (o molde da F66), que a ficha não cita.

# Git e segurança
- **Branch** `f72-revogacao-do-piso-de-leitura`, a partir da `main` em `v1.83.0`, com commits pequenos e frequentes: o git é
  o jeito de desfazer depois, porque o desfazer do Claude Code não cobre comandos de shell. As mensagens vão em pt-BR no
  padrão conventional (`docs(f72): …`, `test(f72): …`, `feat(f72): …`, `ci(f72): …`, `fix(f72): …`, `chore(f72): …`).
- **Documentação primeiro.** Commite esta ordem (`docs/prompts/F72-revogacao-do-piso-de-leitura-ultracode.md`) num commit de
  documentação. O `PLAN-F72.md` vem antes do primeiro commit que toca `supabase/`, `src/`, `scripts/` ou `.github/`.
- **Os commits vão nesta ordem:**
  1. as travas vermelhas (o catálogo invertido, `using (true)`, `ci-passos`, as frases revogadas, o roteiro do rollback);
  2. o instrumento da conta a conta, com o teste de mesa;
  3. as migrations `0249`–`0253`, uma por commit, cada uma com `db:lock`;
  4. o rollback e a cadeia;
  5. o passo do CI;
  6. os roteiros do censo;
  7. o injetor;
  8. os documentos, um commit por documento grande (a MATRIZ, a `ARQUITETURA.md`, o RUNBOOK, a ficha F72 e a F72B, os
     aninhados);
  9. a versão.
- **Pushes agrupados**: cada um custa CI numa cota apertada.
- **PR com `gh pr create`**, como rascunho desde o primeiro push que precisar de CI. O merge acontece quando:
  - `verificar` e `banco-sem-docker` estão verdes;
  - os cinco lotes estão aplicados nos dois bancos, com a conta a conta real limpa a cada lote;
  - o smoke da branch deu 0 falha e o conferidor 0 recusadas em produção.

  A evidência pós-deploy vai por um PR só de documentação, e qualquer correção de código por PR novo.

**Fica fora desta run**, porque é irreversível, afeta outras pessoas ou o modo Auto bloqueia:
- **no git:** push forçado, `git reset --hard`, `git checkout -- .`, `git clean -fd`, amend de commit que não é seu;
- **nas migrations:** editar migration já aplicada, `supabase db push`, `migration repair`, `db reset --linked`, reescrever
  `schema_migrations` além da linha da migration que acabou de aplicar, `cascade`, DDL dinâmica, backfill;
- **nos bancos vivos:**
  - `db:seed`, `db:reset` ou `carga`;
  - qualquer escrita fora dos applies, dos blocos de prova (`transaction_read_only`, terminados em `raise exception`) e do
    rollback autorizado;
  - imprimir ou gravar valor de coluna, id, nome, e-mail, patrimônio, token, a `amostra` das checagens ou texto de linha;
- **nas credenciais:** abrir, filtrar, imprimir ou copiar o `.env.local` (nem você, nem subagente: o incidente de 10/09); ler
  o Gerenciador de Credenciais do Windows; imprimir ou gravar a chave `service_role`, um token ou uma senha;
- **no repositório:** mexer na proteção da `main`, instalar dependência, mexer nos PRs do dependabot, subir número de linha de
  base, editar o `AGENTS.md`.

# Como trabalhar
Delegue só trabalho grande e independente que rode em paralelo; o que você resolve em poucas chamadas, faça direto. Ao criar
um subagente, passe o modelo:
- **haiku**: os censos mecânicos (as citações de `papel_atual` nos roteiros e no injetor; as frases vivas nos documentos; os
  24 pisos de cargo e as funções que os chamam), buscar referências e resumir logs do CI;
- **sonnet**: a adaptação do instrumento da conta a conta e o teste dele, a partir do desenho escrito; os roteiros do censo e
  a cadeia de rollback; o passo do CI e as asserções de `ci-passos.test.ts`; os rascunhos da MATRIZ, da `ARQUITETURA.md`, do
  RUNBOOK e da ficha F72B, depois que os censos estiverem no `PLAN-F72.md`;
- **opus**: a revisão adversarial final e o cético.

Ficam com você, sequenciais: a prova da equivalência caso a caso, a composição dos lotes, as cinco migrations, o rollback, a
inversão do catálogo e os applies. Esse é o caminho crítico, e todo o resto o cita. O prompt de cada subagente diz, com
todas as letras:
- que ele não abre, não filtra e não imprime o `.env.local`;
- que de banco só lê catálogo, contagens, configurações, textos de esquema e hashes, e que não escreve em banco vivo;
- que dado de teste e de roteiro é fictício (regra 2), com a empresa fictícia de domínio `.example`;
- que cada frase que ele escrever sobre o sistema tem a fonte (arquivo:linha ou migration) anotada ao lado no rascunho, e
  que frase sem fonte vai como pendência;
- o que é "pronto" na parte dele e qual checagem rápida rodar antes de devolver (os testes dos arquivos que tocou, `npm run
  typecheck`, `npm run lint`, `npm run db:test:um` nos roteiros tocados, e a `docs-vivos.test.ts` quando mexer em
  documento). Ele trabalha até terminar a parte dele, roda a checagem de verdade e, se não conseguir rodar, diz qual não rodou
  e por quê;
- que volta só com resumo e NÚMEROS MEDIDOS.

Escreva `docs/PLAN-F72.md` antes de implementar. Ele sobrevive à compactação do contexto e é o gabarito da revisão.

Antes de congelar o SHA (Frente F, passo 3), faça uma revisão adversarial em contexto limpo, numa rodada só.
- Subagentes leem o diff pelo SHA (nunca pela árvore de trabalho), contra o `PLAN-F72.md` e os 17 critérios. Eles listam
  todas as lacunas de correção e de requisito com arquivo:linha, evidência e severidade; estilo fica de fora.
- Um subagente opus cético tenta refutar só os achados críticos e altos.

Corrija os que sobreviverem; os demais vão para o relatório. As perguntas:
- Existe uma sessão, de qualquer tipo (membro ativo de duas empresas, desativado numa e ativo na outra, tirado, arquivado,
  plataforma, sem sessão, `anon`, `service_role`), para a qual o recorte sozinho deixa ver uma linha que o piso + recorte não
  deixava?
- Alguma migration toca algo além das 19? Algum corpo de função mudou? Alguma policy fora das 19 mudou de texto?
- O rollback volta de qualquer estado intermediário? Ele está na posição certa em cada roteiro da cadeia?
- O catálogo invertido deixa passar o piso escrito de outro jeito (`papel_atual() is not null` sem o `select`, ou dentro de
  outra função nova)?
- A trava de `using (true)` tem falso positivo ou falso negativo (comentário de bloco, caixa, espaço, `create policy`)?
- O passo do CI pode ficar verde sem rodar o roteiro?
- Alguma asserção ficou mais fraca? Alguma mutação foi apagada em vez de reescrita?
- Algum documento vivo ainda descreve o piso como termo da leitura? Alguma citação histórica foi reescrita?
- Alguma evidência tem valor real de linha?

Tempo importa: não gaste tempo que dá para evitar. Quanto antes chegar a um resultado correto, melhor.

# Relatório final
`docs/RELATORIO-F72.md`, em pt-BR, no padrão dos relatórios da F45 à F71, no tamanho que o conteúdo pede, sem seções de
enchimento, com o roteiro do Johnny no TOPO: o que ficou com ele, passo a passo, e por quê. No mínimo:
- se algum apply, o merge ou a tag ficaram pendentes, os comandos exatos vêm PRIMEIRO (o caminho B completo, se o MCP faltou;
  os lotes que faltam, se o lock não veio);
- **o rollback**, sempre: o `F72-desfaz.sql` (idempotente) e, se o app novo já estiver no ar, o revert do PR e o deploy
  antes;
- **a conferência dele**: entrar com a conta do dia a dia, abrir Ativos, Movimentações, Itens e um relatório, e ver o mesmo
  de ontem; abrir `/api/saude` com `1.84.0`; no dia seguinte, a Parte B do `saude.yml`;
- **a leitura dele**: a ficha F72B, com as perguntas que ela deixa para ele;
- as pendências que continuam dele, das fases anteriores (o cadastro público, as senhas dos gestores,
  `VIEW_SESSION_SECRET`, as issues #103 e #84), sem repetir o passo a passo;
- o `git diff v1.83.0 v1.84.0 --stat`, com o que deve e o que não deve aparecer;
- os lembretes: o próximo prompt é o da **F72B** (os pisos de cargo) ou o da **F73** (o piloto), conforme o Johnny decidir; o
  diagnóstico do #84 continua como entrega avulsa; o seed de duas empresas continua no backlog.

Depois, o relatório traz:
- o que mudou, por arquivo e por quê;
- os números MEDIDOS lado a lado com a ficha, com cada divergência explicada (no mínimo: 19 e não 16, o Storage, as
  migrations e o check);
- as decisões do Johnny e as treze da fase (aponte `DECISOES.md`);
- a prova da equivalência e a conta a conta, emulada e real, por lote e por banco (só contagens);
- a ata da janela;
- o catálogo antes e depois, o smoke, o conferidor, as 13 checagens, o custo, as sabotagens com a saída real e a contagem
  final;
- os 17 critérios autoverificados;
- **uma tabela de tempo**: o início e o fim de cada frente e de cada lote em cada banco (o horário do comando `date`), e
  quantas vezes a suíte completa e o CI rodaram;
- o estado de repouso: o que acontece se o projeto parar aqui por dois meses (a WAP como única empresa, a leitura pelo
  recorte, o catálogo travado, nada agendado por esta fase);
- a seção **"o que este relatório NÃO prova"**. No mínimo:
  - que uma segunda empresa real fica isolada (provado no CI com fixtures; o canário com dois tenants reais é da F73);
  - que os 24 pisos de cargo são redundantes (é a F72B);
  - nada sobre os dados do #84.

Pendências e **backlog nomeado**:
- **F72B**: os 24 pisos de cargo;
- **F73**: o piloto e o que as notas dela listam;
- **o diagnóstico do #84** (entrega avulsa) e **o seed com duas empresas** (16/11-4);
- **Backlog** das fases anteriores, sem mudança: o `RELATORIO-F70C.md` §15 tem a lista inteira, então aponte em vez de
  copiar.

Evidências, não afirmações: a saída real e completa dos comandos. Termine a resposta final com um resumo de até 5 linhas em
pt-BR.

# Idioma
- Narrativa, plano, ata, relatório, documentos e comentários em pt-BR.
- Domínio em português sem acento (`piso`, `recorte`, `lote`, `empresa`); utilitários e infraestrutura em inglês, como o
  repositório já faz. Os nomes que o projeto fixou (`papel_atual`, `empresas_do_membro`, `k_piso_papel`, `REVOGADAS`,
  `CITACOES`, `semComentariosDaGuarda`) ficam como estão, salvo o que a decisão 5 renomear.
- Commits em pt-BR no padrão conventional.
- As mudanças do `registry.ts` vão em LINGUAGEM DE OPERADOR e sem nome de cliente: há teste que recusa as duas coisas.
```

## Condição do /goal (mande logo depois do prompt)

```text
/goal npm run lint, npm run test, npm run build, npx tsc --noEmit e npm run contraste limpos; docs/PLAN-F72.md existe com a tabela das 19 derivada do catalogo dos dois bancos, a prova da equivalencia caso a caso, a ata da janela e os censos; package.json em 1.84.0; docs/RELATORIO-F72.md existe com o rollback, o roteiro do Johnny e a tabela de tempo no topo; a ficha F72 reescrita e a ficha F72B escrita no PLANO-MULTIEMPRESA; e UM destes desfechos: (a) o PR de codigo e o PR de documentacao mergeados com verificar e banco-sem-docker verdes e o passo Isolamento entre empresas no banco-sem-docker travado em ci-passos.test.ts, as migrations 0249 a 0253 aplicadas no ensaio e em producao, nenhuma policy citando papel_atual no catalogo dos dois bancos, as 19 na forma do recorte, as outras 43 policies e os corpos de funcao iguais ao antes, a conta a conta emulada e a real (depois de cada lote) com 0 divergencia nos dois bancos, catalogo_policies.sql invertido e verde, a trava de using (true) verde, o F72-desfaz.sql idempotente ensaiado no CI, docs-vivos.test.ts verde com as frases novas, as 13 checagens iguais aos numeros travados, o conferidor com 0 recusadas, o smoke sem falha antes do merge e depois do deploy, o tempo por rota dentro da regua e a tag v1.84.0 publicada; (b) a main nao estava em v1.83.0 ou havia trabalho aberto: so o PLAN-F72.md, com o motivo no topo do docs/RELATORIO-F72.md; (c) a equivalencia nao se sustentou ou a conta a conta divergiu: nada aplicado (ou F72-desfaz aplicado), PR sem merge, com o caso no topo do docs/RELATORIO-F72.md; (d) o lock nao veio ou o classificador barrou um apply: os lotes aplicados ficam, PR aberto sem merge, com os comandos dos lotes que faltam no topo do docs/RELATORIO-F72.md; (e) sem MCP da Supabase ou sem ensaio: PR aberto sem merge, com o caminho B no topo do docs/RELATORIO-F72.md; (f) uma checagem, o conferidor, o smoke ou o tempo por rota reprovaram: rollback aplicado (ou o comando no topo), PR sem merge ou correcao pendente, e a causa no topo do docs/RELATORIO-F72.md; ou (g) CI ou cota de Actions bloqueados, com a pendencia e o comando no topo do docs/RELATORIO-F72.md; ou pare apos 8 turnos
```

---

## Como executar

### Pré-voo (uma vez, ~15 minutos)

Esta fase mexe só no banco, e não muda nada do que alguém vê. As 19 regras de leitura do acervo perdem uma checagem
repetida: a de julho, que pergunta "a pessoa tem algum cargo ativo?". A regra da empresa, que pergunta "a pessoa é membro
ativo DESTA empresa?", já responde a mesma coisa e decide sozinha desde a F66. Quem foi desativado ou tirado continua sem
ver nada. Na tela não muda nada; muda o que o banco confere por baixo.

O que muda para você como dono do projeto:
- o CI ganha um passo com nome próprio, "Isolamento entre empresas", dentro do job que já é obrigatório;
- a `MATRIZ`, a `ARQUITETURA.md` e o RUNBOOK passam a descrever a leitura sem o piso;
- o plano ganha a ficha da **F72B**, com perguntas para você.

Este arquivo já está salvo em `docs/prompts/F72-revogacao-do-piso-de-leitura-ultracode.md`, **sem commit**. O agente o
commita na branch da fase. O prompt cita os 16 fatos do cabeçalho pelo número, então o arquivo precisa estar lá quando você
colar o bloco.

**1. Confira o ensaio.** Se estiver pausado, abra o projeto `estoque-ti-wap-ensaio` no painel da Supabase e clique em
**Restore**. Sem ensaio, nada vai a produção.

**2. Não mexa em contas, vínculos nem empresas durante a run.** Use o sistema normalmente. O apply de produção pode acontecer
a qualquer hora (10/12-2): cada lote espera no máximo 2 segundos pelo lock e desiste se não conseguir.

**3. A linha de base e o estado.** No PowerShell, na pasta do projeto:

```powershell
cd C:\Users\victor.matusita\ti-wap-inventory-control   # na outra máquina: C:\Users\yukig\...
git checkout main; git pull
npm ci

# A main em v1.83.0 e a árvore limpa.
git tag --list v1.83.0
git log --oneline -3
git status --short          # só deve aparecer docs/prompts/F72-revogacao-do-piso-de-leitura-ultracode.md
Test-Path .git\index.lock   # tem de dar False

# A linha de base tem de estar VERDE antes de começar.
npm run lint; npm run test; npm run build; npx tsc --noEmit; npm run contraste

# Produção com a mesma versão, e os alarmes #84 e #103.
curl.exe -s https://ti-wap-inventory-control.vercel.app/api/saude
& "C:\Program Files\GitHub CLI\gh.exe" run list --workflow saude.yml --limit 3

# O smoke de produção passa HOJE.
node scripts/smoke/smoke-prod.mjs

# gh autenticado.
& "C:\Program Files\GitHub CLI\gh.exe" auth status
```

**4. Configuração do Claude Code** (você já fez nas fases anteriores). Em `C:\Users\victor.matusita\.claude\settings.json`:

```json
{
  "env": { "CLAUDE_CODE_SUBAGENT_MODEL": "sonnet" },
  "autoContinueAtUsageLimit": true
}
```

Em `/permissions`, nada pode negar `git push`, `gh`, `node`, `npx tsx` nem as ferramentas do MCP da Supabase.

**5. Dentro do Claude Code, antes de colar:**
- o MCP da Supabase lista os dois projetos, e um `select 1` responde em CADA um. As ferramentas `execute_sql`,
  `apply_migration`, `list_migrations`, `get_advisors` e `get_logs` estão ligadas;
- `/memory` lista o `CLAUDE.md` do projeto;
- a cota de Actions em github.com/settings/billing tem folga: são dois PRs, e o passo novo acrescenta alguns segundos a cada
  push.

### Rodar (Claude Code Desktop)

1. Abra a pasta do projeto no Code com **Worktree DESLIGADO**. O smoke, o conferidor e o `medir.mjs` leem o `.env.local`, que
   não vai para a worktree, e o prompt proíbe o agente de copiá-lo.
2. Modelo **Opus** (Ctrl+Shift+I) e modo **Auto** (Ctrl+Shift+M).
3. Esforço: em `/effort`, escolha **high** e ligue a chave **Ultracode** (Tab, depois Enter; requer a v2.1.284 ou mais nova).
   Se a chave não aparecer, use `/effort ultracode`, que roda em xhigh: mais lento e mais caro.
4. Cole o bloco do prompt inteiro e, em seguida, mande a linha do `/goal` deste arquivo. Confira o indicador "◎ /goal active"
   e, em ⋮ › **Background tasks**, se o workflow começou.
5. Para deixar rodando sozinho: ligue **Keep computer awake** (Settings › This computer › System) e deixe o notebook na tomada
   e de tampa aberta.

**Onde o classificador de segurança pode barrar:** os `apply_migration` em produção (são cinco), os blocos da conta a conta
com claims, o merge na `main`, o push da tag e o disparo da Parte B. Se barrar, o agente registra, segue no resto e põe o
comando no topo do relatório.

**Custo.** O banco é o caminho crítico e fica com o Opus: a prova da equivalência, os cinco lotes, o rollback e os applies.
Os censos vão em haiku. O instrumento da conta a conta, os roteiros, o passo do CI e os rascunhos dos documentos vão em
sonnet. A revisão adversarial é uma rodada só, com um cético opus só para os achados críticos e altos. A parte lenta é o
apply lote a lote nos dois bancos, com a prova depois de cada lote: são dez ciclos curtos.

**CLI, se preferir o terminal:**

```powershell
'{"ultracode": true}' | Set-Content -Encoding ascii $HOME\ultracode.json   # uma vez, fora do repositório (já existe se você usou na F71)
claude --model opus --effort high --settings $HOME\ultracode.json --permission-mode auto -n f72
# Em versão anterior à v2.1.284, troque "--effort high --settings ..." por "--effort ultracode".
# Cole o prompt e depois a linha do /goal.
```

### Enquanto roda

```powershell
& "C:\Program Files\GitHub CLI\gh.exe" run watch
& "C:\Program Files\GitHub CLI\gh.exe" run view --log-failed
```

Quatro momentos para acompanhar:

1. **O plano.** `docs/PLAN-F72.md` com a tabela das 19 e a prova da equivalência caso a caso. Se aparecer um nome, um e-mail
   ou um id em `docs/f72-evidencias/`, interrompa a sessão.
2. **A conta a conta emulada.** Nos dois bancos, antes de qualquer apply: 0 divergência. Se der diferente de zero, a run para
   sozinha antes de aplicar.
3. **Os lotes.** Cinco no ensaio, depois cinco em produção, cada um com a conta a conta real.
4. **O deploy.** `/api/saude` em `1.84.0` e o smoke limpo.

### Ao voltar

1. **Entre e use o sistema.** Abra Ativos, Movimentações, Itens e um relatório: tudo igual a ontem.
2. **Leia a ficha F72B** no `PLANO-MULTIEMPRESA.md`. Ela tem as perguntas para a próxima conversa, se você quiser fazer a F72B
   antes da F73.
3. `git diff v1.83.0 v1.84.0 --stat`. Devem aparecer:
   - `supabase/migrations/0249_*` a `0253_*`, `supabase/migrations.lock.json`, `supabase/rollback/F72-desfaz.sql`,
     `supabase/tests/f72_rollback.sql`, `catalogo_policies.sql` e os roteiros do censo;
   - `.github/workflows/ci.yml` (só o passo novo) e `src/lib/ci-passos.test.ts`;
   - a trava de `using (true)`; `scripts/perf/conta-a-conta.*`; `scripts/db/mutacoes.*`; `scripts/docs/docs-vivos.test.ts`;
   - `src/lib/versoes/registry.ts`, `package.json`, `CHANGELOG.md`;
   - `docs/**`: a MATRIZ, a `ARQUITETURA.md`, o RUNBOOK, o plano, a ata, o índice gerado, o `PLAN-F72.md`, o relatório e as
     evidências.

   **Não** devem aparecer:
   - migration antiga alterada; função criada ou recriada; policy fora das 19;
   - `src/lib/types/database.ts`; código de tela;
   - o meio de `docs/DECISOES.md`, um `RELATORIO-F*` ou `PLAN-F*` antigo, uma ordem antiga em `docs/prompts/`;
   - `AGENTS.md`; outro workflow além do passo novo;
   - um número que SUBIU em `scripts/smoke/linha-de-base.json`; mudança de dependência no `package-lock.json`.
4. Rode você mesmo `npm run test` uma vez.
5. Veio errado de forma ampla? **Regra dos 2 strikes:** depois de duas correções falhas, peça um prompt novo com o aprendizado
   e rode em sessão limpa.

---

## Suposições que fiz

1. **Suas três escolhas de hoje viraram as decisões 10/12-1 a 10/12-3.**
2. **São 19 policies, não as 16 da ficha.** Medi no catálogo dos dois bancos hoje: as 4 do vocabulário do import (F56) e a de
   `membros` (F62) entraram com o piso, a de `profiles` saiu (F69) e a de Storage saiu (F67B). O agente remede antes de agir.
3. **A troca é inerte.** Os corpos vivos de `papel_atual()` e `empresas_do_membro()` usam o mesmo filtro (membership ativa,
   perfil não arquivado, ou plataforma), e "Tirar da empresa" desliga o `ativo`. O prompt exige que o agente refaça essa prova e
   a confirme conta a conta nos dois bancos antes de qualquer apply.
4. **Cinco lotes, `0249`–`0253`**, pelas famílias da F66 e pelo "3 a 4 por lote" da ficha, do menos lido ao mais quente. O
   agente pode recompor com motivo escrito.
5. **A ficha pedia três cuidados com sessões vivas** (o assistente de movimentação aberto, o visualizador com aba aberta e o
   Realtime). Com a troca inerte, sobra o lock. O agente escreve a ata da janela com os três medidos no código.
6. **"Acima do PISO"**, na trava de `using (true)`, foi lido como "acima da `0070`", a migration do piso.
7. **O `.github/workflows/ci.yml` é tocado só para o passo novo** (10/12-3). A proteção da `main` não muda.
8. **A F72 não recria nenhuma função.** Só o `comment on function` de `papel_atual()` pode mudar, e só se a decisão 13
   justificar.
9. **O próximo prompt depois desta fase** é o da F72B ou o da F73. A ficha F72B traz as perguntas; você escolhe a ordem.
