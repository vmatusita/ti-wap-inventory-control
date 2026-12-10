# F72B — Os pisos de cargo saem, e o cargo sem empresa acaba

Ordem de serviço da fase **F72B** do `PLANO-MULTIEMPRESA.md` (§7). A F72 tirou o piso `papel_atual()` das 19 policies de
leitura. Sobraram 24 policies com um piso de CARGO: `(select public.e_admin())` ou `(select public.pode_escrever())` em AND com
o conjunto da empresa (`empresas_de_admin()` ou `empresas_de_escrita()`). O conjunto decide e o piso só repete, pelo mesmo
argumento da F72: o conjunto só é não vazio para quem tem o cargo NAQUELA empresa (ou é a plataforma), e aí o cargo "mais
forte" de `papel_atual()` já é pelo menos esse. Esta fase apaga o piso das 24 e, por último, apaga as três funções do cargo
sem empresa (`e_admin()`, `pode_escrever()` e `papel_atual()`), como a F67 apagou o `e_dev()` na `0193`. Ao fim, o banco não
tem mais nenhuma noção de cargo que não seja por empresa.

Esta fase entrega:
- **as 24 policies sem o piso de cargo**, em quatro lotes (migrations `0254`–`0257`), com o mesmo nome, o mesmo comando e o
  mesmo `to`, e só o conjunto da classe (na `pendencias_item admin reabre`, o conjunto, o par de `unidades_de_escrita()` e o
  `status`, como hoje);
- **a contração `0258`**: `drop function` de `e_admin()`, `pode_escrever()` e `papel_atual()`, no molde da `0193`, aplicada
  em produção por último, depois do deploy e da janela do `pg_stat_statements` (10/12-4);
- **o catálogo invertido de novo**: nenhuma policy cita as três; cada uma das 24 é exatamente o conjunto da classe; as três
  funções não existem; e uma trava de mesa impede que uma migration nova as recrie;
- **a prova conta a conta** da F72 estendida às policies de escrita (10/12-6);
- **o rollback de um arquivo**, `F72B-desfaz.sql`, que recria as três e devolve o piso, o primeiro da cadeia;
- **os roteiros, o injetor e os testes** que chamavam as três, reescritos para a família por empresa, nenhum mais fraco;
- **os comentários do app e os documentos vivos** sem descrever o cargo sem empresa como coisa de hoje (10/12-5).

Três condições não se negociam:
- **A troca das 24 é inerte, provada antes e depois de cada lote.** Para toda sessão, o conjunto da classe verdadeiro implica
  o cargo (fato 8). Isso é provado três vezes: nos corpos vivos, no CI e conta a conta nos dois bancos. Qualquer divergência,
  em qualquer conta, para a fase.
- **Nada chama as três antes do `drop`.** Nenhum corpo de função (fora de comentário), view, policy, gatilho, job, código do
  app, script, workflow ou papel do PostgREST. A prova é estática, de catálogo e pela janela do `pg_stat_statements`. O
  Postgres não registra dependência de corpo de função: o `drop` nunca avisa quem quebrou.
- **Nenhuma outra função muda.** A família por empresa (`papel_na_empresa`, `e_admin_na`, `pode_escrever_na`, `e_dev_na`), os
  conjuntos, `e_plataforma()`, `unidades_de_escrita()` e as três guardas que citam `e_admin()` só em comentário (fato 5) ficam
  byte a byte. As policies fora das 24 também.

**As decisões do Johnny.**

De 10/12/2026, na conversa que gerou esta ordem (as perguntas da ficha F72B):
1. **(10/12-4) Apagar as três.** `e_admin()`, `pode_escrever()` e `papel_atual()` saem numa contração no molde da `0193`
   (F67, o `e_dev()`): `drop function` sem `if exists` e sem `cascade`, que em produção é a última coisa da fase, depois do
   merge, do deploy, da prova estática e da janela do `pg_stat_statements`. Descartadas: apagar só as duas e manter
   `papel_atual()`; e só tirar o piso das policies, mantendo as três vivas.
2. **(10/12-5) Os comentários na própria F72B.** Todo comentário de `src/**` (fora de teste) e dos `CLAUDE.md` aninhados que
   descreve as três ou o piso de cargo como coisa de hoje sai verdadeiro no mesmo PR. É só comentário: nada executável muda em
   `src/`, salvo a entrada `papel_atual` do mapa de `src/lib/supabase/rpc.ts`, os tipos e os testes. Descartado: deixar para
   uma fase de documentos.
3. **(10/12-6) A prova lógica + o conta a conta.** A prova caso a caso pelos corpos vivos e, nos dois bancos, cada conta ×
   policy × empresa com o predicado de antes e o de depois: emulado antes de cada lote, real depois de cada lote, com a
   sabotagem uma vez no ensaio. Descartado: só a lógica e o CI.

A quinta pergunta da ficha ("existe arquivamento de EMPRESA?") foi respondida por medição: não existe (fato 9).

Herdadas, e aplicadas a esta fase por coerência:
- **(13/11-1)** "dev sou só eu"; **(13/11-2)** expandir e contrair, zero janela; **(13/11-3)** o #84 travado (as 13
  checagens remedidas no começo, e que não podem subir);
- **(10/12-2)** os lotes de `alter policy` a qualquer hora, com `lock_timeout` de 2 s e no máximo 3 tentativas em 30 minutos;
- **(01/12-4 a 01/12-6)** a plataforma pelos conjuntos, fora da trava do último administrador, com o nome legível;
- **(16/11-4)** o seed com duas empresas continua no backlog.

## Estado de partida: os 16 fatos medidos (10/12/2026, ~14:05)

1. **O estado.** `main` em `c7f6db53` (merge do PR #123, o fecho da F72), árvore limpa, tag `v1.84.0` publicada,
   `package.json` em `1.84.0`. A última migration é a `0253` (252 arquivos; a `0029` é um gap real). Esta fase começa na
   **`0254`**. Versão **`1.85.0`**. O ledger: produção com 243 linhas (último `20261210122552`), ensaio com 250
   (`20261210121805`). Há 1 empresa em cada banco. O ensaio roda PG 17.11 e produção PG 17.6.
2. **A ficha.** `PLANO-MULTIEMPRESA.md:2637`, "proposta; só o censo e a pergunta — não é ordem". O censo de origem está em
   `docs/f72-evidencias/A-censo/pisos-de-cargo.md`. Foi feito por leitura do repositório, e a pendência dele (o `prosrc` vivo)
   está nos fatos 4 e 5. Esta ordem converte a ficha em fase e a reescreve.
3. **As 24, no catálogo vivo dos dois bancos** (só `pg_policies`, regex de palavra `\m(e_admin|pode_escrever|papel_atual)\(\)`;
   sem o `\m`, `e_admin\(\)` casa dentro de `empresas_de_admin()`):
   - 62 policies (54 em `public`, 8 em `storage`). 24 citam o piso de cargo, e nenhuma cita `papel_atual()`;
   - por comando: SELECT 2 · INSERT 10 · UPDATE 7 · DELETE 5. Por cargo: `e_admin()` 20 e `pode_escrever()` 4;
   - 5 textos distintos. O md5 da lista ordenada das 24 é `1803c6b4…` e o do catálogo inteiro, `d73bfe05…`, IGUAIS nos dois
     bancos;
   - a lista, por família da F66, na ordem dos comandos da migration da família:
     - vocabulário (`0177`): `unidades_apelidos` (admin insere apelido, admin apaga apelido), `tipos_item` (admin insere
       tipo, admin atualiza tipo), `motivos` (admin insere, admin atualiza, admin apaga), `kits_modelos` (admin insere, admin
       atualiza, admin apaga), `filiais` (admin insere, admin atualiza, admin apaga): 13;
     - registros e vínculos (`0178`): `relatorios_gerados` (operador gera, por `pode_escrever()`), `import_logs` (leitura
       operador — SELECT, operador insere), `eventos_admin` (admin le auditoria — SELECT): 4;
     - cadastros do acervo (`0175`): `colaboradores` (escrita cria colaborador, por `pode_escrever()`; admin atualiza
       colaborador), `itens` (escrita cria item, por `pode_escrever()`; admin atualiza; admin apaga), `anotacoes` (operador
       anota, por `pode_escrever()`): 6;
     - movimento do acervo (`0176`): `pendencias_item` (pendencias_item admin reabre, com o par de `unidades_de_escrita()` e
       `status = 'resolvida'`): 1.
4. **As funções vivas** (md5 do `prosrc`, 8 primeiros caracteres; iguais nos dois bancos): `e_admin` `29f6697f`,
   `pode_escrever` `16ce537b`, `papel_atual` `2ae86edc` (o mesmo da F72), `e_plataforma` `99785673`, `empresas_do_membro`
   `ad30c2d1`, `empresas_de_escrita` `5e3026b2`, `empresas_de_admin` `8b8aaadf`, `papel_na_empresa` `cc7e9733`, `e_admin_na`
   `c7f7e75f`, `pode_escrever_na` `df7ef554`, `e_dev_na` `eb97d8f0`. Todas são `security definer`, executáveis por
   `authenticated` e não por `anon`. `public` tem 146 funções, 92 delas `security definer`. Confira cada corpo contra o arquivo
   (a memória do projeto avisa: o corpo vivo pode divergir do arquivo). `e_admin()` e `pode_escrever()` não mudam desde a
   `0072`; `papel_atual()` foi reescrita na `0225`.
5. **Quem chama as três, no banco.** Fora de comentário, só `e_admin()` e `pode_escrever()` chamam `papel_atual()`, e nada
   chama `e_admin()` nem `pode_escrever()`. Views: 0. **A armadilha:** um regex cru sobre `prosrc` acha mais três:
   `guarda_acervo` (gatilhos em `ativos`, `lancamentos_item` e `movimentacoes`), `membros_guarda_dev` e `profiles_guarda_dev`.
   Mas nas três o nome só aparece em COMENTÁRIO de corpo (`-- … que já checaram e_dev()/e_admin() por dentro`; `0081:21`,
   `0230:122`, `0228:227`). Medido: 0 ocorrências fora de comentário. Elas não são chamadoras e ficam como estão: recriar
   gatilho para editar comentário está fora. Toda checagem de "quem chama" desta fase usa o lexer sem comentário do
   classificador, nunca grep cru.
6. **Quem chama as três pela API.** O `pg_stat_statements` de produção (`stats_reset` em 09/07/2026, `dealloc` 9) registra
   **0 chamadas** de `authenticated`, `anon` ou `service_role` a qualquer das três desde o reset. Só aparecem `postgres`
   (migrations e medições: `papel_atual` 65, `e_admin` 57, `pode_escrever` 16) e `supabase_admin` (1 cada). No app (`src/**`
   fora de teste), nenhuma chamada: `papel_atual` aparece só como entrada do mapa nominal `src/lib/supabase/rpc.ts:211`. Os
   testes que a citam: `src/lib/supabase/linhas-tipos.test.ts:138` (`chamarRpc(client, 'papel_atual')`) e
   `src/lib/queries/relatorios/fronteira-viewer.test.ts:279` (texto analisado). ⚠ O fato 13 da F72 ("o app a chama pela RPC,
   `acesso.ts`") estava superado: `acesso.ts:115` é comentário.
7. **Os tipos.** `src/lib/types/database.ts` tem as três em `Functions` (`e_admin` em `:2062`, `papel_atual` em `:2284`,
   `pode_escrever` em `:2294`). O `db:types:diff` conta 133 funções. O molde da contração de tipo é a F67 (o `e_dev()`; veja
   no `RELATORIO-F67.md` como o `database.ts` foi tratado: hand-fix datado no PR, conferido contra o banco depois da contração).
8. **A equivalência** (censo §4, a refazer nos corpos vivos). Com A = `e_admin()`, B = `empresa_id ∈ empresas_de_admin()`, C
   = `pode_escrever()` e D = `empresa_id ∈ empresas_de_escrita()`, a policy de hoje é A ∧ B (ou C ∧ D), e tirar o piso é seguro
   se B ⇒ A e D ⇒ C em todo estado. Os 12 casos do censo fecham: admin; dev; admin em X e operador em Y; operador; consulta;
   desativado; tirado; arquivado; plataforma sem e com membership; plataforma arquivada; sem sessão. A e C são `coalesce(…,
   false)`, nunca NULL. O ponto de atenção: `papel_atual()` não é por empresa (o cargo mais forte pode vir de outra empresa),
   mas B e D já são por empresa, e é por isso que A ∧ B = B. **Isto é uma medição deste cabeçalho, não uma prova: refaça.**
9. **Não existe arquivamento de empresa.** `public.empresas` tem 10 colunas (`id`, `slug`, `nome`, `razao_social`, `cnpj`,
   `patrimonio_digitos`, `cor_acento`, `config`, `created_at`, `sigla`), nenhuma de situação. O arquivamento é de perfil
   (`profiles.excluido_em`) e de vínculo (`membros.ativo`, `encerrado_em`). A linha 8 do censo fica como está.
10. **As famílias da F66 e a ordem de lock** (`0175`–`0178`: classe ADITIVA, `alter policy` com `set lock_timeout = '2s'` e
    `reset`, sem `begin`/`commit`). A F72 repetiu esse molde nas `0249`–`0253`. A receita do lock está em
    `RUNBOOK-BANCO.md:1818`, e o Anexo F72 descreve o apply lote a lote.
11. **A receita da contração.** A `0193` (F67, o `e_dev()`) e "A janela do `drop`" (`RUNBOOK-BANCO.md:154`, F60): o `drop` vai
    em arquivo separado, sem `if exists`, sem `cascade`, com `lock_timeout` de 2 s. No CI e no ensaio, ele roda na ordem da
    cadeia. Em produção é a última coisa, depois do merge, do deploy (`/api/saude` com a versão e o commit), da prova estática
    e da janela T0 → ≥ 30 min → T1 (Δ = 0 em `authenticated`, `service_role` e `anon`; `dealloc` e `stats_reset` iguais).
    Depois, `notify pgrst, 'reload schema'`.
12. **As travas que citam as três** (grep de palavra; remeça e classifique):
    - roteiros com `e_admin`/`pode_escrever`: `cargo_por_empresa.sql` 30, `cargo_dev.sql` 30, `catalogo_policies.sql` 13,
      `papeis_rls.sql` 12, `definer_sem_tenant.sql` 9, `plataforma_sem_membership.sql` 8, `cargo_equivalencia.sql` 6,
      `isolamento_tenant.sql` 5, `f62_rollback.sql` 2, `catalogo_secdef.sql` 2, e 1 em `troca.sql`, `import_substituir.sql`,
      `conflito_filiais.sql` e `colaborador_estorno.sql`. `papel_atual` aparece em 28 roteiros;
    - `scripts/db/mutacoes.mjs`: 26 citações de `e_admin`/`pode_escrever` e 29 de `papel_atual`;
    - Vitest: 5 arquivos de teste em `src/` citam `e_admin`/`pode_escrever`, e uns 8 citam `papel_atual`. Parte é lista
      histórica e fica, como `migrations-f38.test.ts:796/892` e `rollback-f69b.test.ts:46`;
    - `catalogo_policies.sql`: a 6a (nenhuma policy cita `papel_atual`), a 6a-quater (as 19 = o recorte), a 16a (a classe; a
      `empresas_do_membro` só nas SELECT das 19, que é "a trava que impede a F72B de afrouxar o cargo por engano", ata da F72,
      item j) e `k_piso_cargo` (`eventos_admin`, `import_logs`, `_bkp_relatorios_gerados_f6a`);
    - `scripts/perf/conta-a-conta.mjs` já compara `e_admin()` com `empresas_de_admin()` no bloco da F66 (`:158–174`): é o
      molde do bloco desta fase.
13. **Os comentários** (10/12-5): 52 linhas em 30 arquivos de `src/**` (fora de teste) citam `e_admin()`, `pode_escrever()` ou
    `papel_atual()`, mais `src/lib/auth/CLAUDE.md` e `supabase/CLAUDE.md`. Uma parte é história datada (fica) e a outra
    descreve o sistema de hoje (muda): classifique. O espelho TS em `src/lib/auth/papeis.ts` (`podeEscrever` em `:91`,
    `eAdmin` em `:103`) continua, porque é o cargo da navegação; só o comentário "espelha `e_admin()`" muda.
14. **O rollback e a cadeia.** O `F72-desfaz.sql` recoloca `papel_atual()` nas 19 e falha se a função não existir. Por isso o
    `F72B-desfaz.sql` vem ANTES dele em toda a cadeia: primeiro recria as três (corpo vivo byte a byte, grants e `comment`) e
    depois devolve o piso às 24.
15. **A linha de base** (`RELATORIO-F72.md` §10.2):
    - CI: 357 arquivos e 10.813 casos; 88 roteiros e 1.791 asserções; o passo "Isolamento entre empresas" com 53 asserções;
      injetor 253/253; `db:types:diff` com 41 relações, 379 colunas e 133 funções;
    - catálogo: funções 146, `security definer` 92; policies 62 (em `public`: DELETE 6 · INSERT 14 · SELECT 23 · UPDATE 11);
    - advisors de segurança 8 · 2 · 59 · 1 (o `authenticated_security_definer` em 59, que deve cair 3 com o `drop`);
    - `REVOGADAS` 17 · `CITACOES` 20;
    - as 13 checagens travadas: `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 ·
      detentor_em_estado_sem_dono 1` e as outras 0 em produção; `operador_sem_filial 1` no ensaio;
    - o conta a conta: produção com 14 contas + a sessão sem conta, ensaio com 5 + 1;
    - o conferidor em produção: 277 pontos e 0 recusadas; o smoke: 117 OK · 1 aviso · 0 falha;
    - a mediana dos p50 logados: 394,7 ms depois do deploy da F72 (régua: teto de 1,15× o "antes" medido nesta fase).
16. **As pendências do Johnny** (o cadastro público, as senhas no formato antigo, `VIEW_SESSION_SECRET`, as issues #103 e #84)
    não são desta fase. Elas entram no relatório só como lembrete.

## As frentes, e por que nesta ordem

- **A: o censo, a prova e o "antes".** Nada se escreve sem a tabela das 24, a prova caso a caso e a lista de quem chama as
  três (nenhum).
- **B: as travas, vermelhas antes da troca.**
- **C: o banco**: quatro lotes de `alter policy`, a contração e um rollback idempotente.
- **D: os roteiros, o injetor, os testes e os tipos**, que precisam funcionar sem as três, porque o CI aplica a cadeia
  inteira.
- **E: os comentários e os documentos**, escritos depois do comportamento congelado.
- **F: o fechamento**: ensaio, produção lote a lote, merge, deploy, a janela, a contração em produção, a tag.

## Prompt (copie o bloco inteiro)

```text
ultracode

# Missão
Executar a fase F72B do `docs/PLANO-MULTIEMPRESA.md` (§7): os pisos de cargo saem, e o cargo sem empresa acaba. Ao terminar:
- as 24 policies que hoje carregam `(select public.e_admin())` ou `(select public.pode_escrever())` em AND com o conjunto da
  empresa leem e escrevem SÓ pelo conjunto da classe (`empresas_de_admin()` ou `empresas_de_escrita()`; na `pendencias_item
  admin reabre`, o conjunto, o par de `unidades_de_escrita()` e o `status`, como hoje). Mesmo nome, mesmo comando, mesmo `to`.
  Elas mudam em quatro lotes, nas migrations `0254`–`0257`, aplicadas no ensaio e em produção lote a lote, com a prova conta a
  conta antes e depois de cada lote;
- a contração `0258` derruba `e_admin()`, `pode_escrever()` e `papel_atual()` (10/12-4). Ela foi aplicada no ensaio na ordem
  da cadeia e em produção por último, depois do merge, do deploy, da prova estática e da janela do `pg_stat_statements` com
  Δ = 0;
- nenhuma outra função muda, e nenhuma policy fora das 24 muda (md5 antes e depois, nos dois bancos);
- `catalogo_policies.sql` afirma que nenhuma policy cita as três, que cada uma das 24 é exatamente o conjunto da classe, e que
  nenhuma escrita nem auditoria lê pelo recorte de leitura (a 16a da F72); `catalogo_secdef.sql` e o catálogo de funções
  afirmam que as três não existem. Uma trava de mesa recusa migration nova que as recrie;
- o `F72B-desfaz.sql` recria as três e devolve o piso, idempotente de qualquer estado (com ou sem a `0258`), o primeiro da
  cadeia, antes do `F72-desfaz.sql`;
- os roteiros, o injetor e os testes que chamavam as três foram reescritos para a família por empresa ou para o comportamento
  da policy, nenhum mais fraco, cada troca declarada;
- os comentários de `src/**` e dos `CLAUDE.md` aninhados, e os documentos vivos, não descrevem o cargo sem empresa como coisa
  de hoje (10/12-5). As frases revogadas estão em `docs-vivos.test.ts`, e a emenda F72B está na `MATRIZ`;
- a ficha F72B está reescrita com o escopo real, e a F73 ganhou a nota do que esta fase deixa.

Uma run, um PR de código e documentação, e um PR só de documentação pós-contração, com a tag. Versão `1.85.0`, migrations
`0254`–`0258`.

# Contexto

## Leia antes de escrever qualquer coisa
- `docs/PLANO-MULTIEMPRESA.md`:
  - §0, §1, §3 e §4 (as regras comuns);
  - a ficha **F72** (`:2590`) e a ficha **F72B** (`:2637`) inteiras;
  - a ficha **F73**, para saber o que NÃO antecipar;
  - o §8 (item 18) e o §10.
- Este arquivo, `docs/prompts/F72B-pisos-de-cargo-ultracode.md`: o cabeçalho com os **16 fatos medidos** e as decisões
  10/12-4 a 10/12-6. Este prompt os cita pelo número.
- `CLAUDE.md`, `AGENTS.md` (não se edita), `supabase/CLAUDE.md`, `scripts/db/CLAUDE.md` e `src/lib/auth/CLAUDE.md`.
- `docs/README.md`, com as regras para quem escreve documentação.
- `docs/RUNBOOK-BANCO.md`: o topo (os passos 1 a 8), "A janela do `drop`" (`:154`), "O lock: um lote por família" (`:1818`),
  "A prova conta a conta", o Anexo F67 (`:1947`) e o Anexo F72.
- `docs/MATRIZ-REGRAS.md`: R-ACC-25, R-ACC-29, R-ACC-32, R-ACC-50, a doutrina do predicado (R-ACC-63 a R-ACC-72) e a emenda
  F72 (R-ACC-223 a R-ACC-229).
- `docs/ADR-002-papeis-e-permissoes.md` §13 a §26.
- `docs/f72-evidencias/A-censo/pisos-de-cargo.md`, o censo de origem.
- **Os moldes:**
  - a **F72** (a irmã desta fase): `PLAN-F72.md`, as migrations `0249`–`0253`, `supabase/rollback/F72-desfaz.sql`,
    `supabase/tests/f72_rollback.sql`, o bloco `f72` de `scripts/perf/conta-a-conta.mjs`,
    `src/lib/validators/using-true-f72.test.ts` e o `RELATORIO-F72.md`;
  - a **F67** (a contração de função): a `0193`, o `RELATORIO-F67.md` (a janela, a prova estática e o `database.ts`) e o Anexo
    F67 do RUNBOOK;
  - a **F66**: as migrations `0175`–`0178` (as famílias e a ordem de lock) e o bloco da F66 de `conta-a-conta.mjs` (`:158–174`,
    que já compara `e_admin()` com `empresas_de_admin()`).
- O código, nesta ordem:
  - as migrations `0072` (as três como são hoje, exceto `papel_atual`), `0225` (`papel_atual()` e os conjuntos), `0185`
    (`papel_na_empresa`), `0224` (`e_plataforma()`), `0245` (tirar da empresa) e as `0175`–`0178`;
  - os roteiros do fato 12, `_asserts.sql` e os `f6*_rollback.sql`/`f7*_rollback.sql`;
  - `scripts/db/{mutacoes.mjs,mutacoes.test.mts,rodar-roteiros.sh,classificar-migration.mjs,corpo-vigente.mjs}` e
    `scripts/perf/conta-a-conta.mjs`;
  - `src/lib/supabase/rpc.ts`, `src/lib/auth/papeis.ts` e `src/lib/types/database.ts`.

## O diagnóstico: confira cada ponto você mesmo antes de aceitar
São 16 fatos, no cabeçalho. Remeça cada um contra o disco e os dois bancos de hoje antes de agir. Onde a sua medição
contrariar o número escrito, a sua medição ganha, desde que vá para o relatório. Os que mais importam:
- **fato 1**: a `main` está em `v1.84.0`, sem trabalho aberto? Qual é a primeira migration e a versão?
- **fato 3**: as 24, derivadas do CATÁLOGO dos dois bancos (`pg_policies`, regex de palavra em `qual` e `with_check`,
  `public` e `storage`), nunca de lista nem de grep nos arquivos. O texto normalizado de cada uma e o hash do catálogo
  inteiro, pela mesma fórmula nos dois bancos;
- **fatos 4 e 8**: os corpos VIVOS das três, dos conjuntos e de `e_plataforma()`, nos dois bancos, comparados aos arquivos. A
  implicação B ⇒ A e D ⇒ C escrita caso a caso, com os 12 casos do censo e o que mais a medição achar;
- **fatos 5 e 6**: quem chama as três. No banco: todo `pg_proc` de todo esquema que não seja de sistema, views, policies,
  gatilhos, `cron.job` (se a extensão existir) e os hooks do Supabase, com o lexer sem comentário. Fora do banco: as Edge
  Functions do projeto (`list_edge_functions`, se houver alguma), `src/**`, `scripts/**` e `.github/workflows/**`. E o
  `pg_stat_statements` por papel (só contagem e papel, nunca o texto de uma consulta que carregue dado);
- **fato 12**: cada citação das três nos roteiros, no injetor e nos testes, classificada entre "chama a função" (muda) e
  "cita a história" (fica);
- **as 13 checagens** nos dois bancos, na primeira hora. Elas viram a linha travada. Só `chave, total`.

## Comandos que já existem: use, não reinvente
- `npm run lint` · `npm run test` · `npm run typecheck` (= `npx tsc --noEmit`) · `npm run build` · `npm run contraste` ·
  `npm run verificar:actions`. Para a checagem rápida: `npx vitest run <arquivos>`.
- `npm run db:lock`, obrigatório no commit de cada migration. `node scripts/db/classificar-migration.mjs` (e `--censo`).
- `npm run db:test`, `npm run db:test:um <roteiro>`, `npm run db:test:mutations` e `npm run db:types:diff` precisam de
  Postgres e rodam no job `banco-sem-docker`. Na mesa, só num Postgres descartável (a F70B à F72 usaram PGlite). O CI é a
  autoridade.
- `node scripts/perf/conta-a-conta.mjs` (gerar, analisar, embrulhar) e `node scripts/perf/medir-rls.mjs`, os dois pelo canal
  MCP e com o diretório de trabalho FORA do repositório.
- `node scripts/perf/medir.mjs` para o tempo por rota, antes e depois do deploy.
- Na Frente F:
  - `node scripts/smoke/smoke-prod.mjs`;
  - `NODE_OPTIONS=--conditions=react-server npx tsx --env-file=.env.local scripts/formas/conferir.mts
    --alvo=ensaio|producao --saida=docs/f72b-evidencias/…`;
  - a Parte B: `gh workflow run saude.yml -f alvo=producao -f partes=b`.
- O MCP da Supabase:
  - `list_projects`;
  - `restore_project`, só no ensaio e se ele estiver pausado;
  - `execute_sql`, só leitura, salvo as exceções escritas aqui;
  - `apply_migration`, `list_migrations`, `get_advisors` (segurança e performance), `get_logs`, `list_edge_functions` e
    `generate_typescript_types`.
- A documentação oficial atual (regra 6), só se precisar: o lock de `ALTER POLICY` e de `DROP FUNCTION` no Postgres 17, o
  `pg_stat_statements` (`track`, `pg_stat_statements_info`) e o cache de esquema do PostgREST (`notify pgrst`).

Não rode `db:seed`, `db:reset`, `db:types` com `--linked` nem `carga`. Não rode `supabase db push`, `migration repair` nem
`db reset --linked`. Não suba `next dev`/`next start` contra o ensaio nem contra produção.

# Escopo

## Dentro: seis frentes, nesta ordem

### Frente A: o censo, a prova da equivalência e o "antes"
- **Os 16 fatos remedidos**, com o número medido ao lado do escrito.
- **A tabela das 24**: tabela, policy, comando, texto de hoje, texto depois, classe (admin ou escrita), lote, e se a tabela
  está no Realtime. Ela sai do catálogo dos dois bancos, e os dois têm de concordar. Se não concordarem, isso é bloqueio (ver
  "Bloqueios").
- **A prova da equivalência, em três camadas:**
  - nos corpos vivos (fatos 4 e 8), caso a caso, escrita no `PLAN-F72B.md`. Inclua a `pendencias_item admin reabre`: o par e o
    `status` ficam, só o cargo sai;
  - no CI, pelo que já existe: `papeis_rls.sql`, `cargo_por_empresa.sql`, `cargo_dev.sql`, `plataforma_sem_membership.sql` e
    `isolamento_tenant.sql`. Confira que cada caso escrito tem um cenário que o exercita, e acrescente o que faltar (por
    exemplo, o admin em X e o operador em Y escrevendo em Y; o consulta inserindo; o arquivado com membership ativa);
  - **conta a conta, emulada, nos dois bancos, ANTES de qualquer apply** (10/12-6, decisão 7).
- **O censo de quem chama as três** (fatos 5 e 6): banco, Edge Functions, app, scripts, workflows e `pg_stat_statements` por
  papel. O resultado esperado é "ninguém, fora de comentário". As três guardas que citam `e_admin()` em comentário entram
  nominalmente, com o porquê de ficarem.
- **O censo das travas** (fato 12): cada asserção, roteiro, mutação e teste, com o destino (muda e como, ou fica e por quê).
  Nenhuma asserção é afrouxada: troca-se por uma igual ou mais forte, declarada.
- **O censo dos comentários** (fato 13, 10/12-5) e **o das frases vivas** nos documentos: cada ocorrência classificada entre
  descrição de hoje (muda) e citação histórica (fica, contada).
- **O "antes" dos dois bancos, só leitura:**
  - o hash do catálogo de policies e o texto das 24;
  - o md5 dos corpos das funções de `public`, a contagem de funções e de `security definer`, e os grants das três;
  - as 13 checagens (só `chave, total`);
  - os advisors por nível e nome;
  - o ledger;
  - o T0 do `pg_stat_statements` para as três, por papel, com `dealloc` e `stats_reset` (é a linha de base da janela; a
    janela de verdade é a da Frente F).
- **O custo**: o `medir-rls.mjs` nas leituras de `eventos_admin` e `import_logs` com e sem o piso, no ensaio (e em produção,
  só leitura, se o canal existir). Antes, o tempo por rota pelo `medir.mjs`, com a régua escrita ANTES de medir.
- `docs/PLAN-F72B.md` com tudo isso, as decisões e a ordem das migrations e do rollback, **antes do primeiro commit que toca
  `supabase/`, `src/`, `scripts/` ou `.github/`**.

### Frente B: as travas, vermelhas
Cada uma vermelha contra a `main` de hoje (ou contra uma sabotagem, quando a de hoje já passa), com a saída real em
`docs/f72b-evidencias/B-travas/`:
- **O catálogo invertido** (decisão 5): nenhuma policy cita `e_admin()`, `pode_escrever()` nem `papel_atual()`, e as 24 têm
  exatamente a forma da classe. Vermelha hoje, nas 24.
- **As funções que não existem** (decisão 5): `e_admin()`, `pode_escrever()`, `papel_atual()` e `e_dev()` ausentes de
  `public`; a contagem de `security definer` no número novo. Vermelha hoje.
- **O cargo sem empresa não volta** (decisão 6): uma trava de mesa (o molde de `using-true-f72.test.ts`, com o lexer que
  descarta comentário) reprova qualquer migration acima da `0258` que EXECUTE `create [or replace] function` de uma das
  quatro. Passa hoje; a prova é uma sabotagem.
- **As frases revogadas** (decisão 11): `docs-vivos.test.ts` com as frases novas em `REVOGADAS`. Vermelha hoje nos documentos
  vivos que descrevem o cargo sem empresa.
- **O rollback** (decisão 4): `f72b_rollback.sql` exige que o `F72B-desfaz.sql` devolva o catálogo de policies e os corpos das
  três à impressão de antes da `0254`, a partir de QUALQUER estado: o final (com a `0258`), um intermediário de lotes (sem a
  `0258`) e o estado de antes (idempotência). Vermelho até o arquivo existir.

### Frente C: o banco (migrations `0254`–`0258`)
- **Os lotes de policy, `0254`–`0257`** (decisão 1). Cada um:
  - só `alter policy "<nome>" on public.<tabela> …` das policies do lote, com o texto de hoje MENOS o termo de cargo, e nada
    mais. `using` e `with check` como a policy tem hoje;
  - `set lock_timeout = '2s';` no topo e `reset lock_timeout;` no fim, sem `begin`/`commit` (o molde da `0176` e das
    `0249`–`0253`);
  - o cabeçalho de classe validado pelo classificador; o porquê, a equivalência e a reversão no cabeçalho; a VERIFICAÇÃO
    PÓS-APPLY no rodapé (só catálogo: as policies do lote na forma nova, o resto igual);
  - `npm run db:lock` no mesmo commit.
- **A contração, `0258`** (10/12-4, decisão 8): `drop function public.e_admin(); drop function public.pode_escrever(); drop
  function public.papel_atual();`, nessa ordem (as duas que chamam antes da chamada), sem `if exists`, sem `cascade`, com
  `lock_timeout` de 2 s, e o cabeçalho no molde da `0193` (o QUANDO, a prova estática, a janela). Classe pelo classificador.
- `supabase/rollback/F72B-desfaz.sql` (decisão 4): primeiro recria as três que faltarem, com o corpo VIVO do "antes" byte a
  byte, os mesmos atributos (`stable`, `security definer`, `search_path`), os grants (`revoke` de `public`/`anon`, `grant` a
  `authenticated`, como o "antes" medir) e o `comment`; depois o `notify pgrst`; depois o piso de volta nas 24, na ordem
  inversa dos lotes, com o mesmo `lock_timeout`. Idempotente, de qualquer estado.
- Nenhuma outra função criada, recriada ou derrubada. Nenhuma policy fora das 24. Nenhuma linha.

### Frente D: os roteiros, o injetor, os testes e os tipos
- **A regra de substituição** (decisão 9), escrita no `PLAN-F72B.md` antes de qualquer reescrita: uma asserção que chamava
  `e_admin()`/`pode_escrever()`/`papel_atual()` como função passa à família por empresa (`e_admin_na(<empresa>)`,
  `pode_escrever_na(<empresa>)`, `papel_na_empresa(<empresa>)`) ou ao comportamento da policy (a escrita aceita ou recusada
  com o `42501` esperado), nunca a algo mais fraco. A prova da F72 "recorte não vazio ⇔ piso não nulo" (a P7 de
  `cargo_por_empresa.sql`) passa a "recorte não vazio ⇔ `papel_na_empresa` não nulo em alguma empresa", ou ao que a medição
  mostrar equivalente.
- **Os roteiros do censo**, um por um, cada mudança declarada. `catalogo_policies.sql` e `catalogo_secdef.sql` pela decisão 5.
- **A cadeia de rollback**: `f72b_rollback.sql` novo. O `F72B-desfaz.sql` entra antes do `F72-desfaz.sql` em cada roteiro da
  cadeia (`f62` … `f72`), e os rollbacks da F62 à F72 são medidos com a F72B no lugar.
- **O injetor** (decisão 10): as mutações novas, o destino de cada mutação que dependia das três (reescrita para o estado novo,
  com o porquê) e o teto `253 → N` exato.
- **Os testes de `src/`**: `linhas-tipos.test.ts` troca a RPC de prova por uma que existe; a entrada `papel_atual` sai de
  `src/lib/supabase/rpc.ts`; as listas históricas ficam (fato 12).
- **Os tipos** (decisão 12): as três saem de `src/lib/types/database.ts` pelo molde da F67, e o `db:types:diff` fica verde com
  a cadeia inteira (133 → 130 funções).
- A trava "o cargo sem empresa não volta" e as da Frente B, verdes.

### Frente E: os comentários e os documentos
1. **Os comentários** (10/12-5): as linhas do censo que descrevem o sistema de hoje, em `src/**` (fora de teste) e nos
   `CLAUDE.md` de `src/lib/auth` e `supabase`, reescritas para o que vale: o cargo é por empresa (a família `_na` e os
   conjuntos), e o piso de cargo saiu na F72B. As citações históricas datadas ficam. Só comentário: nenhum token executável
   muda, o que o `git diff --word-diff` dos arquivos tocados prova (salvo `rpc.ts`, os tipos e os testes).
2. **A `MATRIZ-REGRAS.md`**: a emenda F72B, com o próximo número `R-ACC` medido (a última é a R-ACC-229). Ela fixa:
   - a escrita e a auditoria decidem pelo conjunto da classe, sozinho, com a prova;
   - não existe cargo sem empresa no banco: `e_admin()`, `pode_escrever()`, `papel_atual()` e `e_dev()` não existem e não
     voltam, com a trava;
   - a escrita nunca lê pelo recorte de leitura (a 16a), reafirmada;
   - `force row level security` continua proibido (R-ACC-228).
   As R-ACC que citam as três no presente ficam emendadas com ponte datada, nunca reescritas.
3. **A `ARQUITETURA.md`** §4 e o §10, se citarem as três; o **`ADR-002`** e a **spec §3**, só onde o censo achar uma descrição
   das três como coisa de hoje.
4. **`docs-vivos.test.ts`**: as frases revogadas com o porquê e as migrations `0254`–`0258`, e as citações históricas em
   `CITACOES`, contadas.
5. **O `RUNBOOK-BANCO.md`**: o Anexo F72B (os lotes, o lock, a prova conta a conta antes e depois de cada lote, a janela da
   contração, a ordem de apply, o rollback e a posição dele na cadeia).
6. **O `PLANO-MULTIEMPRESA.md`**:
   - a ficha F72B reescrita, com o escopo real, as decisões 10/12-4 a 10/12-6, a resposta medida da pergunta 5 e as
     divergências medidas. O ✅ vai com a versão no título, depois do fecho;
   - a nota F72B na ficha F73 (o que esta fase deixa: o cargo só por empresa, a trava, o bloco conta a conta de escrita como
     molde de "nada mudou para a WAP");
   - a linha do §11, que sai de "proposta" e entra na contagem.
7. **Os índices** (`docs/README.md` e `docs/prompts/README.md`) e a **ata** em `docs/DECISOES.md`: as decisões 10/12-4 a
   10/12-6 e as treze da fase. O índice gerado (`docs/DECISOES-INDICE.md`) é regenerado pelo script, nunca à mão.

### Frente F: o fechamento, nesta ordem
1. `1.85.0` no `package.json`, uma entrada no `CHANGELOG.md` e uma no topo de `src/lib/versoes/registry.ts`, em LINGUAGEM DE
   OPERADOR, sem nome de cliente. A fase é invisível: duas frases honestas sobre o efeito real (decisão 13), nunca "nada mudou
   para você".
2. A revisão adversarial de "Como trabalhar", e as correções que ela pedir.
3. **O SHA de código congelado**: o último commit do PR que toca `src/**`, `scripts/**`, `supabase/**` ou `.github/**`,
   gravado no `PLAN-F72B.md`. Depois dele, nesse PR, só `docs/**`, os aninhados e `CHANGELOG.md`.
4. O CI do PR verde sobre esse SHA (`verificar` e `banco-sem-docker`), com os roteiros, o injetor e o `db:types:diff`.
5. **No ENSAIO**, pelo `apply_migration` do MCP, com o `name` certo e o texto EXATO do arquivo (md5 contra o arquivo). Logo
   antes do primeiro lote, refaça o "antes".
   - `0254` a `0257`, um de cada vez. Depois de cada lote: as policies do lote na forma nova, o resto do catálogo e os corpos
     byte a byte, e a conta a conta **real** com 0 divergência. A sabotagem do instrumento, uma vez, no primeiro lote.
   - Depois, a `0258` (o ensaio não tem app: lá o `drop` não espera deploy). Em seguida: as três ausentes, o `notify pgrst`, os
     advisors, as 13 checagens iguais e o conferidor com 0 recusadas.

   Divergiu? Rode o `F72B-desfaz.sql` no ensaio, ache a causa raiz e refaça o ciclo com a correção em migration NOVA.
6. **Em PRODUÇÃO, só os lotes `0254`–`0257`**, lote a lote (10/12-2: a qualquer hora), dentro de 24 h do commit das
   migrations, com as mesmas provas de catálogo e a conta a conta real depois de cada lote. Sem o lock depois de 3 tentativas
   em 30 minutos, pare (ver "Bloqueios"). Depois do último lote:
   - as 13 checagens iguais;
   - `node scripts/smoke/smoke-prod.mjs` a partir da branch (o app no ar ainda é o `1.84.0`, então isso prova o código velho
     contra o banco novo);
   - o conferidor contra PRODUÇÃO, com 0 recusadas;
   - os advisors.

   A `0258` NÃO roda em produção aqui. Nenhuma função de escrita roda em produção. Algo reprovou? `F72B-desfaz.sql` imediato,
   antes do diagnóstico, sem merge, com o registro no topo do relatório.
7. A ata e o `docs/RELATORIO-F72B.md` com o que já dá para escrever. O PR sai do rascunho, e o merge acontece com os dois
   checks verdes.
8. **O deploy e a conferência, só leitura**: `/api/saude` com `1.85.0` e o commit do merge; o smoke com 0 falha; o tempo por
   rota (`medir.mjs`), depois × antes, dentro da régua.
9. **A janela da contração** (decisão 8), pela receita do RUNBOOK:
   - a prova estática no SHA do merge: nenhuma chamada às três em `src/**`, `scripts/**` e `.github/**` fora de teste,
     roteiro, `F72B-desfaz.sql` e citação histórica classificada;
   - T0 do `pg_stat_statements` (só depois do deploy), pelo menos 30 minutos de espera e T1: Δ = 0 para as três em
     `authenticated`, `service_role` e `anon`, com `dealloc` e `stats_reset` iguais em T0 e T1.

   Enquanto espera, adiante o PR de documentação.
10. **A `0258` em PRODUÇÃO**, com o texto exato do arquivo. Depois:
    - as três ausentes, o `notify pgrst, 'reload schema'`, as funções em `public` e os `security definer` nos números novos;
    - o smoke com 0 falha, o conferidor com 0 recusadas, as 13 checagens iguais;
    - os advisors (o `authenticated_security_definer` cai 3, e nada novo);
    - o tempo por rota, dentro da régua;
    - os tipos gerados do banco (`generate_typescript_types`) sem as três, iguais ao `database.ts` da `main` no bloco
      `Functions` (evidência; se divergirem, a correção vai por PR novo, com CI).

    Algo reprovou? `F72B-desfaz.sql` em produção (ele recria as três primeiro), registro no topo, correção por PR novo.
11. **A Parte B** do `saude.yml`, disparada à mão: a deriva sem pendente (a `0258` como a mais nova) e as 13 checagens nos
    números travados. Número maior ou achado novo é bloqueio.
12. Um PR SÓ de documentação, com a evidência pós-contração e o fecho do relatório. A tag anotada `v1.85.0` vai no merge dele,
    o commit final da fase, e é publicada.

## Fora: não toque
- **Das outras fases:**
  - **F73**: o piloto, a segunda empresa real, as telas sem sessão, o cadastro público (é do Johnny), a retenção, a
    restauração por tenant e o seed com duas empresas (16/11-4).
- **O que esta ordem não autoriza:**
  - criar, recriar ou derrubar qualquer função que não seja as três (o `F72B-desfaz.sql` só recria as três), inclusive a
    família por empresa, os conjuntos, `e_plataforma()`, `unidades_de_escrita()`, `perfis_de_colegas()`,
    `pode_ler_arquivo_termo()` e as guardas `guarda_acervo`, `membros_guarda_dev` e `profiles_guarda_dev` (os comentários
    de corpo delas que citam `e_admin()` ficam; eles entram no relatório como história);
  - mexer em policy fora das 24: as 19 de leitura (F72), `profiles`, `_bkp_relatorios_gerados_f6a` (lê por
    `e_dev_na(empresa_legada())`), as 8 de Storage, as que já leem ou escrevem pela família `_na`;
  - a porta pública e as duas funções de `anon`;
  - mudar código de `src/` que roda no app. Em `src/`, só os comentários (10/12-5), a entrada de `rpc.ts`, o `database.ts`,
    o registry e os testes. O espelho TS de `papeis.ts` (`eAdmin`, `podeEscrever`) fica, com o comportamento intacto;
  - a proteção da `main` e os workflows (`.github/workflows/**` não muda nesta fase);
  - `update` ou backfill em banco vivo; editar migration aplicada; `cascade`; `if exists` no `drop`; DDL dinâmica;
  - consertar os dados do #84, ou subir a linha de base do alarme ou do smoke (13/11-3);
  - afrouxar o classificador, a guarda de topo, a doutrina do predicado, os catálogos das F48 a F72, a trava de `using
    (true)`, a 16a, ou pôr exceção nominal sem motivo e sem contagem;
  - reescrever documento datado: relatórios, `PLAN-F*`, ordens em `docs/prompts/`, o conteúdo existente de `DECISOES.md`, as
    entradas antigas do `registry.ts` e as R-ACC antigas (emenda-se com ponte datada);
  - dependência nova, `.env*`, `scratchpad/`, `Claude outputs/`, os PRs do dependabot, o Gerenciador de Credenciais do
    Windows e a Vercel.

# Critérios de aceitação
1. `npm run lint`, `npm run test`, `npm run typecheck` e `npm run build` limpos. `npm run contraste` e `npm run
   verificar:actions` verdes. No CI, o `banco-sem-docker` verde com o passo "Isolamento entre empresas", todos os roteiros, o
   injetor e o `db:types:diff` (130 funções).
2. `docs/PLAN-F72B.md` existe antes do primeiro commit que toca `supabase/`, `src/`, `scripts/` ou `.github/`, com:
   - os 16 fatos remedidos;
   - a tabela das 24, derivada do catálogo dos dois bancos;
   - a prova da equivalência caso a caso;
   - o censo de quem chama as três (ninguém, fora de comentário);
   - os censos das travas, dos comentários e das frases vivas;
   - a regra de substituição dos roteiros;
   - as treze decisões;
   - a ordem das migrations e a do rollback.
3. A prova conta a conta EMULADA rodou nos dois bancos antes do primeiro apply, com 0 divergência. A sabotagem acusou no
   ensaio. Saíram só contagens.
4. As `0254`–`0258` são as únicas migrations: quatro lotes só de `alter policy` das 24 e a contração só com os três `drop`,
   classes validadas, `lock_timeout` de 2 s, rollback no rodapé, `db:lock` no mesmo commit.
5. Nos dois bancos, no fim:
   - nenhuma policy de `public` ou de `storage` cita `e_admin()`, `pode_escrever()` ou `papel_atual()`, conferido pelo
     CATÁLOGO, não por grep;
   - as 24 têm exatamente a forma da classe;
   - as outras 38 policies estão byte a byte iguais ao "antes";
   - as três funções não existem; todos os outros corpos de função estão byte a byte iguais; as funções de `public` e os
     `security definer` estão nos números novos (o esperado é 143 e 89);
   - a conta a conta REAL deu 0 divergência depois de CADA lote.
6. Em produção, a `0258` rodou depois do deploy e da janela com Δ = 0 (`dealloc` e `stats_reset` iguais), com a prova
   estática registrada.
7. `catalogo_policies.sql` e `catalogo_secdef.sql` estão invertidos e verdes no CI, e cada sabotagem do piso de volta, da
   função recriada e da escrita pelo recorte de leitura derruba pelo menos um deles.
8. A trava "o cargo sem empresa não volta" está verde, recusa a sabotagem e não acusa comentário.
9. O rollback está em `supabase/rollback/F72B-desfaz.sql`: idempotente, ensaiado no CI a partir do estado final (com a
   `0258`), de um intermediário (sem a `0258`) e do estado de antes, e na posição certa da cadeia, com os rollbacks da F62 à
   F72 medidos com a F72B no lugar.
10. O injetor tem as mutações novas, cada uma detectada pelo cenário nomeado, as que dependiam das três com o destino
    declarado, e o teto no número exato.
11. Nenhuma asserção ficou mais fraca: cada troca de roteiro e de teste está declarada no relatório, com o antes e o depois.
12. Para a WAP nada mudou: o smoke com 0 falha antes do merge (o app velho contra o banco novo), depois do deploy e depois da
    `0258`; o conferidor com 0 recusadas; as 13 checagens nos números travados; o tempo por rota dentro da régua.
13. Os comentários de `src/**` e dos aninhados, e os documentos vivos, não descrevem as três como coisa de hoje
    (`docs-vivos.test.ts` verde, com as frases novas e as citações contadas). Nenhum token executável mudou nos arquivos
    tocados só por comentário. A emenda F72B da `MATRIZ`, o Anexo F72B do RUNBOOK, a ficha F72B reescrita e a nota na F73.
14. As decisões estão em `DECISOES.md`, e o índice gerado foi regenerado.
15. `package.json` em `1.85.0`, e `CHANGELOG.md` e `registry.ts` com entrada. A tag anotada `v1.85.0` foi publicada no merge
    do PR de documentação; se não foi, o motivo e o comando estão no topo do relatório.
16. As sabotagens A a H estão com saída real em `docs/f72b-evidencias/`.
17. Nenhum dado real (nome, e-mail, id, patrimônio, texto de linha, texto de consulta do `pg_stat_statements` que carregue
    dado, a `amostra` das checagens) em migration, teste, roteiro, evidência ou log. Ninguém abriu o `.env.local`.
18. `docs/RELATORIO-F72B.md` segue o padrão da F45 à F72, com o roteiro do Johnny no topo, a tabela de tempo, o estado de
    repouso e a seção "o que este relatório NÃO prova".

# Verificação: rode de verdade
Depois de cada etapa, rode só a checagem rápida da área que mudou: `npx vitest run <os testes dos arquivos tocados>`, `npm
run typecheck` e `npm run lint`. Na mesa, com o Postgres descartável, rode os roteiros tocados com `npm run db:test:um`. A
suíte completa (`npm run test`, perto de 10,8 mil casos) e o `npm run build` rodam uma vez, antes de congelar o SHA, e de
novo só se o código mudar depois disso. Tudo o que é SQL passa pelo `banco-sem-docker` do PR, e cada push custa CI numa
cota apertada: agrupe os pushes. Se algo falhar, corrija a causa raiz.

**O isolamento entre os lotes**: na mesa, aplique a cadeia até cada parada (`0254`, … `0257`, `0258`) e rode
`isolamento_tenant.sql`, `papeis_rls.sql`, `cargo_por_empresa.sql` e `plataforma_sem_membership.sql` em cada uma, com a saída
real. No CI, a cadeia inteira. O catálogo invertido vale só para o estado final; nas paradas intermediárias ele fica de fora,
e isso vai escrito.

Os testes são o contrato do comportamento: não os desative, pule nem edite para passar. Em particular, não faça nada disto:
- tirar uma policy da lista do catálogo sem a asserção invertida no lugar;
- trocar uma asserção que chamava `e_admin()` por uma que não confere cargo nenhum;
- apagar uma mutação que deixou de se aplicar em vez de reescrevê-la para o estado novo;
- pôr uma frase revogada em `CITACOES` quando ela descreve o sistema de hoje;
- trocar detecção por `skip`;
- mudar uma asserção existente sem declarar no relatório.

Se um teste estiver errado de fato, registre em `DECISOES.md` e explique no relatório. Se a falha persistir depois de umas 3
tentativas, mude de abordagem e registre a troca.

A ordem dos portões:
1. A conta a conta emulada limpa nos dois bancos, as travas e o CI verdes liberam o ensaio.
2. O ensaio com os quatro lotes, a conta a conta real limpa a cada um, a `0258` e o conferidor liberam produção.
3. Produção com os quatro lotes, a conta a conta real, o smoke da branch e o conferidor limpos liberam o merge.
4. O deploy com o smoke e o tempo por rota na régua libera a janela.
5. A janela com Δ = 0 e a prova estática liberam a `0258` em produção.
6. A `0258` com o smoke, o conferidor e as checagens limpos libera a Parte B.
7. A Parte B limpa libera o fechamento.

Provas obrigatórias, cada uma com a saída real em `docs/f72b-evidencias/`:
- **Sabotagem A, o piso de volta.** O `e_admin()` reposto numa das 24 (numa transação desfeita, na mesa): o catálogo acusa.
- **Sabotagem B, o cargo afrouxado.** Uma das 24 de admin com `empresas_de_escrita()` (o operador apagaria uma filial), e
  uma com `empresas_do_membro()` (o consulta escreveria): o catálogo acusa as duas (forma e 16a), e o `papeis_rls.sql` acusa a
  escrita indevida.
- **Sabotagem C, a função de volta.** Uma migration temporária que recria `papel_atual()`: a trava de mesa acusa, e o
  catálogo de funções acusa no CI. Um comentário com o mesmo texto: não acusa.
- **Sabotagem D, o instrumento.** A conta a conta com uma comparação invertida, só no ensaio: devolve divergência maior que
  zero.
- **Sabotagem E, o desativado, o tirado e o arquivado.** Na mesa, sem o piso: nenhum dos três escreve em nenhuma das 22 de
  escrita nem lê as 2 de auditoria.
- **Sabotagem F, a frase velha.** A frase revogada reposta num documento vivo: `docs-vivos.test.ts` acusa.
- **Sabotagem G, o rollback.** O `F72B-desfaz.sql` a partir do estado final, de dois lotes aplicados e do estado de antes
  devolve o catálogo e os corpos à impressão de antes da `0254`. E o `F72-desfaz.sql` depois dele também roda. Os rollbacks
  da F62 à F72, com a saída real.
- **Sabotagem H, o chamador escondido.** Na mesa, uma função temporária que chama `pode_escrever()` fora de comentário: o
  censo de chamadores (o mesmo instrumento da Frente A) a acha. Uma que só a cita em comentário: não acha.
- **A contagem final**, antes × depois:
  - testes (arquivos e casos), roteiros e asserções do CI;
  - mutações e teto;
  - as policies por esquema e comando, as que citam as três (24 → 0) e o hash do catálogo;
  - as funções e os `security definer` de `public`; os grants a `authenticated`;
  - os advisors por nível e nome;
  - as frases revogadas por documento vivo (descrição × citação); os comentários por arquivo (mudados × históricos);
  - as 13 checagens;
  - a conta a conta (contas, policies, divergências) por lote e por banco;
  - a janela (T0, T1, Δ por papel, `dealloc`, `stats_reset`);
  - o conferidor (pontos, linhas, recusadas) no ensaio e em produção;
  - o custo das 2 leituras de auditoria (`medir-rls`) e o tempo por rota;
  - o `npm run build` colado por inteiro.

# Autonomia e decisões
Você está rodando sozinho: ninguém vai responder perguntas nem aprovar nada até o fim, então decida e siga. Para decidir,
use nesta ordem:
1. uma medição sua contra o disco, os bancos de hoje e a documentação oficial;
2. as decisões do Johnny abaixo;
3. a ficha da F72B, menos as divergências que esta ordem declara;
4. este prompt, no que ele detalha;
5. as convenções do repositório (`CLAUDE.md`, `AGENTS.md`, `docs/README.md`, `RUNBOOK-BANCO.md`, a MATRIZ, o ADR-002, o
   código existente, os moldes da F72, da F67 e da F66);
6. a opção mais simples e reversível.

Registre cada decisão não óbvia em `docs/DECISOES.md`, com data, contexto, escolha e motivo.

Uma mensagem sem chamada de ferramenta encerra o turno, e a run para ali. Então não encerre o turno com um resumo que
anuncia o próximo passo em vez de dá-lo, com uma oferta de continuar se eu quiser, com uma lista de decisões para mim
quando nenhuma delas trava o resto, nem porque o turno ficou longo ou uma etapa terminou. A espera da janela da contração
também não é motivo para parar: adiante o PR de documentação e confira de novo. Notas de andamento são bem-vindas, junto com
a próxima chamada de ferramenta. Pare quando o trabalho estiver pronto e verificado, ou quando nada mais puder andar sem mim,
e aí diga exatamente o que falta.

**As decisões do Johnny:**
- **10/12-4, as funções**: apagar `e_admin()`, `pode_escrever()` e `papel_atual()` numa contração no molde da `0193`, por
  último em produção, depois do deploy e da janela.
- **10/12-5, os comentários**: atualizados na própria F72B; só comentário, nenhum comportamento.
- **10/12-6, a prova**: a lógica pelos corpos vivos + o conta a conta nos dois bancos, emulado antes e real depois de cada
  lote, com a sabotagem no ensaio.
- **Herdadas, aplicadas aqui**: 13/11-1, 13/11-2 e 13/11-3; 10/12-2; 01/12-4 a 01/12-6; 16/11-4.

**As treze decisões que esta fase precisa tomar por escrito:**
1. **Os lotes.** A composição, a ordem e o porquê. A proposta segue as famílias da F66, na ordem dos comandos de cada
   migration da família, com no máximo 4 tabelas por lote, do menos usado ao mais quente:
   - `0254`: vocabulário I (`unidades_apelidos`, `tipos_item`, `motivos`): 7 policies;
   - `0255`: vocabulário II (`kits_modelos`, `filiais`): 6;
   - `0256`: registros e vínculos (`relatorios_gerados`, `import_logs`, `eventos_admin`): 4;
   - `0257`: cadastros e movimento (`colaboradores`, `itens`, `anotacoes`, `pendencias_item`): 7;
   - `0258`: a contração.

   Entre dois lotes, o banco fica num repouso válido: umas policies com o piso e outras sem, inerte (fato 8). Escreva isso.
2. **A forma final de cada uma das 24.** O texto de hoje menos o termo de cargo, derivado do catálogo vivo e conferido por
   igualdade de texto normalizado contra o que o catálogo vai devolver. Confira contra `predicado-policies.mjs` (R1–R3). Na
   `pendencias_item admin reabre`, escreva o texto inteiro e prove que o par e o `status` ficaram.
3. **A classe das migrations.** A proposta é ADITIVA para os quatro lotes (o molde das `0249`–`0253`) e o que o classificador
   disser para a `0258` (a `0193` foi ADITIVA). Quem decide é o classificador, sem afrouxar. Escreva o que ele disse.
4. **O rollback.** Um `F72B-desfaz.sql` só: recria as três que faltarem com o corpo do "antes" (de `pg_get_functiondef` dos
   dois bancos, que têm de concordar com o arquivo), os atributos, os grants e o `comment`; faz o `notify pgrst`; devolve o
   piso às 24 na ordem inversa dos lotes, com `lock_timeout`. Idempotente, de qualquer estado. A posição dele: antes do
   `F72-desfaz.sql` em toda a cadeia. O `f72b_rollback.sql` prova a volta a partir dos três estados da Frente B.
5. **A inversão do catálogo.**
   - A 6a passa a reprovar qualquer policy de `public` ou de `storage` que cite `e_admin()`, `pode_escrever()` ou
     `papel_atual()`, com fronteira de palavra (o `e_admin` dentro de `empresas_de_admin` não conta).
   - Uma asserção nova afirma que cada uma das 24 é exatamente a forma da sua classe, por igualdade de texto (o molde da
     6a-quater), com as listas no catálogo numa fonte só.
   - O destino de `k_piso_cargo`: a proposta é renomeá-la para o que ela passa a ser (as tabelas cuja leitura é de cargo, pelo
     conjunto de admin). A 16a fica como está.
   - `catalogo_secdef.sql` e o catálogo de funções: `e_admin`, `pode_escrever`, `papel_atual` e `e_dev` ausentes de
     `public`, e a contagem de `security definer` no número novo.
6. **A trava "o cargo sem empresa não volta".** Onde mora (a proposta: um teste de mesa sobre `supabase/migrations/`, com o
   lexer do classificador, no molde de `using-true-f72.test.ts`), o universo (toda migration acima da `0258`, inclusive as
   futuras), as variantes (caixa, espaço, `create function` com e sem `or replace`, com e sem `public.`) e as exceções (só o
   `F72B-desfaz.sql`, que não é migration).
7. **A prova conta a conta.** O bloco `f72b` de `conta-a-conta.mjs`, sem perder o modelo fechado (o validador byte a byte, a
   sabotagem só no ensaio, só contagens, `transaction_read_only`, o bloco terminado em `raise exception`). O predicado de uma
   policy de escrita depende de `empresa_id` (e, na `pendencias_item`, também do par e do `status`), então o universo é cada
   conta × cada uma das 24 × cada valor de chave que existe (as empresas, e os pares da `pendencias_item` medidos só por
   contagem):
   - emulada: o texto de hoje × o texto sem o piso, avaliados como expressão no mesmo bloco;
   - real: a policy nova (do catálogo) × o texto de antes, guardado no instrumento.

   As contas: as memberships ativas, as desativadas e as tiradas, a plataforma e a sessão sem conta. O real roda só antes da
   `0258`, porque o texto de antes chama `e_admin()`. Depois da `0258`, a prova é o catálogo, o smoke, o conferidor e as
   checagens: escreva isso. O teste de mesa do instrumento acompanha.
8. **A janela e a contração.** A prova estática (o que conta como chamada e o que conta como citação histórica), o T0 e o T1
   (o mínimo de 30 minutos, a consulta só por papel e por função, sem texto de consulta na evidência), os critérios (Δ = 0 em
   `authenticated`, `service_role` e `anon`; `dealloc` e `stats_reset` iguais) e o que fazer se não fechar (Bloqueios). O
   `notify pgrst` depois do `drop`.
9. **A regra de substituição dos roteiros e dos testes.** Escrita antes de qualquer reescrita, com um exemplo de cada tipo:
   a função chamada direto, a prova de equivalência (a P7) e o comentário de roteiro. A reescrita por arquivo vai para
   subagentes só depois de escrita.
10. **O injetor.**
    - As mutações novas. As candidatas: o `e_admin()` recriado e posto de volta numa policy de escrita; uma das 24 de admin com
      `empresas_de_escrita()`; uma das 24 com `empresas_do_membro()`; a `pendencias_item admin reabre` sem o par.
    - O destino de cada mutação que dependia das três (o fato 12 conta 55 citações): reescrita para a família `_na` ou para os
      conjuntos, ou o porquê de sair (por exemplo, a mutação de um corpo que deixou de existir, que só pode morrer junto com
      ele, declarada).
    - O teto exato.
11. **As frases revogadas.** Quais entram em `REVOGADAS`, com o porquê e as migrations. As candidatas: "`e_admin()` e
    `pode_escrever()` dentro das policies de escrita", o piso de cargo, "`papel_atual()` continua como função do app", "os
    24 pisos de cargo" no presente. Quais viram `CITACOES` contadas, e por quê. A normalização é a que a trava já usa.
12. **Os tipos.** Como as três saem do `database.ts` (o molde da F67: o hand-fix datado no PR, e a conferência contra o banco
    depois da contração em produção), e o `db:types:diff` verde com a cadeia inteira.
13. **A versão e o texto do registry.** Duas frases honestas, em linguagem de operador, sobre o efeito real (cada pessoa
    continua podendo cadastrar, editar e apagar exatamente o que podia, pela regra do cargo na empresa), sem vocabulário de
    desenvolvedor, sem nome de cliente e nunca "nada mudou".

**Bloqueios reais, e o que fazer em cada um.** Se a mesma falha voltar depois de umas 3 tentativas, mude de abordagem e
registre.
- **A `main` não está em `v1.84.0`**, ou há trabalho de outra fase sem commit na árvore. Não comece a Frente C. Entregue só
  o `PLAN-F72B.md` com o censo e ponha no topo do relatório o que achou.
- **O catálogo dos dois bancos não bate com o fato 3**: outra policy com o piso de cargo, uma das 24 com forma inesperada, ou
  os dois bancos discordando. Derive a lista da sua medição. Uma policy com forma que a prova não cobre fica fora da fase, com
  o motivo no `PLAN-F72B.md`; e, enquanto ela citar uma das três, a `0258` não roda (a policy quebraria).
- **A equivalência não se sustenta**: um caso em que o conjunto passa e o cargo não, ou a conta a conta emulada com
  divergência maior que zero. Pare a Frente C. Nada vai a banco vivo. O caso, só com contagens, vai no topo do relatório e na
  ficha.
- **Aparece um chamador real das três** (fora de comentário: função de qualquer esquema, view, gatilho, job, Edge Function,
  script, workflow, ou chamada de `authenticated`/`service_role`/`anon` no `pg_stat_statements`). Os lotes de policy podem
  seguir, porque são inertes e independentes disso. A `0258` não roda em lugar nenhum além do CI e da mesa até o chamador
  sair por PR próprio. Registre o chamador (nome e papel, sem dado) no topo do relatório e na ficha.
- **A janela não fecha** (Δ > 0 em algum papel, ou `dealloc`/`stats_reset` mudaram): não aplique a `0258` em produção.
  Identifique o chamador só por papel e pela forma normalizada da consulta, sem dado, e repita a janela uma vez. Se de novo
  não fechar, a `0258` fica pendente em produção, com o comando exato no topo do relatório. As 24 ficam sem o piso, porque é um
  estado válido e não pede rollback. A sonda de deriva vai abrir alarme em 24 h: registre.
- **O ensaio pausou, ou o MCP não alcança um dos bancos.** Tente o `restore_project` no ensaio, se a ferramenta existir, e
  espere `ACTIVE_HEALTHY`. Não procure token, não leia o Gerenciador de Credenciais e não abra o `.env.local`. Sem ensaio,
  nada vai a produção: entregue tudo o que não depende de banco vivo, com o PR ABERTO e SEM merge, e o caminho B no topo do
  relatório.
- **O lock não veio** (10/12-2): tente de novo, no máximo três vezes em 30 minutos. Não suba o timeout nem mate sessões.
  Depois da terceira, pare de aplicar. Os lotes já aplicados ficam (repouso válido), e os seguintes não sobem. O PR fica
  aberto sem merge, com o comando de cada lote que falta no topo do relatório.
- **A conta a conta real dá divergência depois de um lote**, em qualquer banco: rode o `F72B-desfaz.sql` naquele banco
  imediatamente, antes do diagnóstico. Depois, a causa raiz, o registro no topo e nada de merge.
- **O smoke, o conferidor ou o tempo por rota reprovam.** Antes do merge: `F72B-desfaz.sql` em produção, sem merge. Depois do
  deploy e antes da `0258`: o revert do PR e o deploy primeiro, depois o `F72B-desfaz.sql`. Depois da `0258`: o
  `F72B-desfaz.sql` (recria as três e o piso), e a correção por PR novo. Registre a medição. Não suba a régua.
- **Os números das checagens mudaram** depois da linha travada. Se foi a fase, rollback e bloqueio no topo. Se não foi (o
  dado de produção andou sozinho), registre os números (só número), não conserte nada e declare em "o que este relatório NÃO
  prova".
- **Como se aplica um rollback num banco vivo.** Pelo `execute_sql` do MCP, com o conteúdo EXATO de
  `supabase/rollback/F72B-desfaz.sql` que o CI ensaiou. Pelo `execute_sql`, o arquivo inteiro é uma transação: um `55P03`
  ou `40P01` desfaz a chamada inteira, então repita, ou mande um bloco por chamada. Se o classificador barrar, não reformule:
  o comando exato vai no topo do relatório.
- **Advisor de segurança novo** depois de um lote ou da `0258`, não declarado. Se cita uma das 24 ou uma função tocada,
  rollback antes do diagnóstico. Se não cita, é lint novo da Supabase: registre e siga.
- **Cota de Actions esgotada ou CI fora do ar:** contorne se for seguro; senão, entregue o resto e registre a pendência.
  Nenhuma migration toca banco real sem o CI tê-la rodado.
- **Recusa do classificador de segurança** em qualquer ação (um apply, o `drop` em produção, a conta a conta com claims, o
  merge, o push da tag, o disparo de workflow, o rollback): registre, não repita, não reformule, siga no que não depende dela e
  ponha o comando no topo do relatório.

Uma medição sua que contrarie este prompt ou a ficha ganha da frase escrita, desde que esteja no relatório. Declare também o
que este prompt muda na ficha:
- de "proposta" a fase, com as três decisões e a resposta medida da pergunta 5;
- a contração das três funções (a ficha só perguntava);
- os comentários do app nesta fase;
- as migrations `0254`–`0258`;
- o censo de chamadores com as três guardas que citam `e_admin()` só em comentário, que a ficha não viu.

# Git e segurança
- **Branch** `f72b-pisos-de-cargo`, a partir da `main` em `v1.84.0`, com commits pequenos e frequentes: o git é o jeito de
  desfazer depois, porque o desfazer do Claude Code não cobre comandos de shell. As mensagens vão em pt-BR no padrão
  conventional (`docs(f72b): …`, `test(f72b): …`, `feat(f72b): …`, `fix(f72b): …`, `chore(f72b): …`).
- **Documentação primeiro.** Commite esta ordem (`docs/prompts/F72B-pisos-de-cargo-ultracode.md`) num commit de
  documentação. O `PLAN-F72B.md` vem antes do primeiro commit que toca `supabase/`, `src/`, `scripts/` ou `.github/`.
- **Os commits vão nesta ordem:**
  1. as travas vermelhas (o catálogo invertido, as funções ausentes, a trava de mesa, as frases revogadas, o roteiro do
     rollback);
  2. o instrumento da conta a conta e o censo de chamadores, com os testes de mesa;
  3. as migrations `0254`–`0257`, uma por commit, cada uma com `db:lock`;
  4. a `0258`, com `db:lock`;
  5. o rollback e a cadeia;
  6. os roteiros do censo, um commit por roteiro grande;
  7. o injetor;
  8. os testes de `src/`, `rpc.ts` e o `database.ts`;
  9. os comentários, um commit por área (`src/lib/actions`, `src/lib/auth`, `src/lib/queries`, `src/components`, os
     aninhados);
  10. os documentos, um commit por documento grande (a MATRIZ, a `ARQUITETURA.md`, o RUNBOOK, a ficha F72B e a nota da F73);
  11. a versão.
- **Pushes agrupados**: cada um custa CI numa cota apertada.
- **PR com `gh pr create`**, como rascunho desde o primeiro push que precisar de CI. O merge acontece quando:
  - `verificar` e `banco-sem-docker` estão verdes;
  - os quatro lotes estão aplicados nos dois bancos, com a conta a conta real limpa a cada lote, e a `0258` no ensaio;
  - o smoke da branch deu 0 falha e o conferidor 0 recusadas em produção.

  A evidência pós-contração vai por um PR só de documentação, e qualquer correção de código por PR novo.

**Fica fora desta run**, porque é irreversível, afeta outras pessoas ou o modo Auto bloqueia:
- **no git:** push forçado, `git reset --hard`, `git checkout -- .`, `git clean -fd`, amend de commit que não é seu;
- **nas migrations:** editar migration já aplicada, `supabase db push`, `migration repair`, `db reset --linked`, reescrever
  `schema_migrations` além da linha da migration que acabou de aplicar, `cascade`, `if exists` no `drop`, DDL dinâmica,
  backfill;
- **nos bancos vivos:**
  - `db:seed`, `db:reset` ou `carga`;
  - qualquer escrita fora dos applies, dos blocos de prova (`transaction_read_only`, terminados em `raise exception`) e do
    rollback autorizado;
  - `pg_stat_statements_reset()` (zera a evidência da janela);
  - imprimir ou gravar valor de coluna, id, nome, e-mail, patrimônio, token, a `amostra` das checagens, texto de linha ou
    texto de consulta do `pg_stat_statements`;
- **nas credenciais:** abrir, filtrar, imprimir ou copiar o `.env.local` (nem você, nem subagente: o incidente de 10/09); ler
  o Gerenciador de Credenciais do Windows; imprimir ou gravar a chave `service_role`, um token ou uma senha;
- **no repositório:** mexer na proteção da `main` ou nos workflows, instalar dependência, mexer nos PRs do dependabot, subir
  número de linha de base, editar o `AGENTS.md`.

# Como trabalhar
Delegue só trabalho grande e independente que rode em paralelo; o que você resolve em poucas chamadas, faça direto. Ao criar
um subagente, passe o modelo:
- **haiku**: os censos mecânicos (as citações das três nos roteiros, no injetor e nos testes; os comentários de `src/**`; as
  frases vivas nos documentos; os workflows e os scripts), buscar referências e resumir logs do CI;
- **sonnet**: a reescrita dos roteiros, um subagente por roteiro grande (`cargo_por_empresa.sql`, `cargo_dev.sql`,
  `papeis_rls.sql`, `definer_sem_tenant.sql` …), em paralelo, cada um com a regra de substituição já escrita no
  `PLAN-F72B.md`; o injetor; o bloco `f72b` da conta a conta e o teste dele, a partir do desenho escrito; os comentários de
  `src/**`, um subagente por área; os rascunhos da MATRIZ, da `ARQUITETURA.md`, do RUNBOOK e da ficha F72B;
- **opus**: a revisão adversarial final e o cético.

Ficam com você, sequenciais: a prova da equivalência caso a caso, o censo de chamadores, a composição dos lotes, as cinco
migrations, o `F72B-desfaz.sql`, a inversão do catálogo, a regra de substituição, os applies e a janela. Esse é o caminho
crítico, e todo o resto o cita. O prompt de cada subagente diz, com todas as letras:
- que ele não abre, não filtra e não imprime o `.env.local`;
- que de banco só lê catálogo, contagens, configurações, textos de esquema e hashes, e que não escreve em banco vivo;
- que dado de teste e de roteiro é fictício (regra 2), com a empresa fictícia de domínio `.example`;
- que uma asserção reescrita é igual ou mais forte que a de antes, e que cada troca vai numa tabela (arquivo:linha, antes,
  depois, por que é igual ou mais forte) devolvida com o trabalho;
- que um subagente de comentários só muda texto de comentário, e roda `git diff --word-diff` para provar que nenhum token
  executável mudou;
- que cada frase que ele escrever sobre o sistema tem a fonte (arquivo:linha ou migration) anotada ao lado no rascunho, e
  que frase sem fonte vai como pendência;
- o que é "pronto" na parte dele e qual checagem rápida rodar antes de devolver (os testes dos arquivos que tocou, `npm run
  typecheck`, `npm run lint`, `npm run db:test:um` nos roteiros tocados, e a `docs-vivos.test.ts` quando mexer em
  documento). Ele trabalha até terminar a parte dele, roda a checagem de verdade e, se não conseguir rodar, diz qual não rodou
  e por quê;
- que volta só com resumo e NÚMEROS MEDIDOS.

Escreva `docs/PLAN-F72B.md` antes de implementar. Ele sobrevive à compactação do contexto e é o gabarito da revisão.

Antes de congelar o SHA (Frente F, passo 3), faça uma revisão adversarial em contexto limpo, numa rodada só.
- Subagentes leem o diff pelo SHA (nunca pela árvore de trabalho), contra o `PLAN-F72B.md` e os 18 critérios. Eles listam
  todas as lacunas de correção e de requisito com arquivo:linha, evidência e severidade; estilo fica de fora.
- Um subagente opus cético tenta refutar só os achados críticos e altos.

Corrija os que sobreviverem; os demais vão para o relatório. As perguntas:
- Existe uma sessão, de qualquer tipo (admin em X e operador em Y, consulta, desativado numa empresa e ativo na outra, tirado,
  arquivado com membership ativa, plataforma com e sem membership, plataforma arquivada, sem sessão, `anon`, `service_role`),
  para a qual o conjunto sozinho deixa escrever (ou ler a auditoria) onde o piso + conjunto não deixava?
- Alguma das 24 ficou com o conjunto errado (de escrita onde era de admin, ou o recorte de leitura)? A `pendencias_item admin
  reabre` perdeu o par ou o `status`?
- Sobrou algum chamador das três, em qualquer lugar, fora de comentário? A `0258` quebraria alguma coisa?
- O `F72B-desfaz.sql` volta de qualquer estado, recria as três com o corpo, os atributos e os grants exatos, e está antes do
  `F72-desfaz.sql` em todo roteiro da cadeia?
- O catálogo invertido deixa passar o piso escrito de outro jeito (sem o `select`, com outro nome, numa função nova que
  embrulhe o cargo sem empresa)?
- A trava de mesa tem falso positivo ou falso negativo (comentário de bloco, caixa, espaço, sem `public.`)?
- Alguma asserção ficou mais fraca? Alguma mutação foi apagada em vez de reescrita sem o porquê declarado?
- Algum comentário de `src/` mudou um token executável? Algum comentário ou documento vivo ainda descreve as três como coisa
  de hoje? Alguma citação histórica foi reescrita?
- Alguma evidência tem valor real de linha ou texto de consulta?

Tempo importa: não gaste tempo que dá para evitar. Quanto antes chegar a um resultado correto, melhor.

# Relatório final
`docs/RELATORIO-F72B.md`, em pt-BR, no padrão dos relatórios da F45 à F72, no tamanho que o conteúdo pede, sem seções de
enchimento, com o roteiro do Johnny no TOPO: o que ficou com ele, passo a passo, e por quê. No mínimo:
- se algum apply, a `0258` em produção, o merge ou a tag ficaram pendentes, os comandos exatos vêm PRIMEIRO (o caminho B, se o
  MCP faltou; os lotes que faltam, se o lock não veio; a `0258` e a janela a refazer, se ela não fechou);
- **o rollback**, sempre: o `F72B-desfaz.sql` (idempotente, recria as três e devolve o piso) e, se o app novo já estiver no
  ar, o revert do PR e o deploy antes;
- **a conferência dele**: entrar com a conta do dia a dia; abrir Ativos, Movimentações, Itens e um relatório; fazer uma
  escrita que ele faria de qualquer jeito (uma anotação, um colaborador, um tipo de item) e ver que funciona como ontem; abrir
  `/api/saude` com `1.85.0`; no dia seguinte, a Parte B do `saude.yml`;
- as pendências que continuam dele, das fases anteriores (o cadastro público, as senhas dos gestores,
  `VIEW_SESSION_SECRET`, as issues #103 e #84), sem repetir o passo a passo;
- o `git diff v1.84.0 v1.85.0 --stat`, com o que deve e o que não deve aparecer;
- os lembretes: o próximo prompt é o da **F73** (o piloto), que tem pré-requisitos de custo que são dele; o diagnóstico do #84
  continua como entrega avulsa; o seed de duas empresas continua no backlog.

Depois, o relatório traz:
- o que mudou, por arquivo e por quê;
- os números MEDIDOS lado a lado com a ficha e com este cabeçalho, com cada divergência explicada;
- as decisões do Johnny e as treze da fase (aponte `DECISOES.md`);
- a prova da equivalência e a conta a conta, emulada e real, por lote e por banco (só contagens);
- o censo de chamadores e a janela (T0, T1, Δ por papel);
- a tabela das asserções trocadas (cada uma com o antes e o depois, e por que é igual ou mais forte);
- o catálogo antes e depois, o smoke, o conferidor, as 13 checagens, o custo, as sabotagens com a saída real e a contagem
  final;
- os 18 critérios autoverificados;
- **uma tabela de tempo**: o início e o fim de cada frente, de cada lote em cada banco, da janela e da `0258` em cada banco
  (o horário do comando `date`), e quantas vezes a suíte completa e o CI rodaram;
- o estado de repouso: o que acontece se o projeto parar aqui por dois meses (a WAP como única empresa, o cargo só por
  empresa, o catálogo travado, nada agendado por esta fase);
- a seção **"o que este relatório NÃO prova"**. No mínimo:
  - que uma segunda empresa real fica isolada na escrita (provado no CI com fixtures; o canário com dois tenants reais é da
    F73);
  - que nenhum cliente fora do app chamaria as três depois da janela (a janela prova só o que chamou nela);
  - quanto tempo cada `alter policy` e cada `drop` segurou o lock;
  - nada sobre os dados do #84.

Pendências e **backlog nomeado**:
- **F73**: o piloto e o que as notas dela listam;
- **o diagnóstico do #84** (entrega avulsa) e **o seed com duas empresas** (16/11-4);
- os comentários de corpo de `guarda_acervo`, `membros_guarda_dev` e `profiles_guarda_dev` que citam `e_admin()`/`e_dev()`
  como história: saem na próxima vez que alguma fase recriar essas funções por outro motivo, nunca por si só;
- **Backlog** das fases anteriores, sem mudança: o `RELATORIO-F70C.md` §15 e o `RELATORIO-F71.md` §15 têm a lista, então aponte
  em vez de copiar.

Evidências, não afirmações: a saída real e completa dos comandos. Termine a resposta final com um resumo de até 5 linhas em
pt-BR.

# Idioma
- Narrativa, plano, ata, relatório, documentos e comentários em pt-BR.
- Domínio em português sem acento (`piso`, `cargo`, `conjunto`, `lote`, `empresa`); utilitários e infraestrutura em inglês,
  como o repositório já faz. Os nomes que o projeto fixou (`e_admin`, `pode_escrever`, `papel_atual`, `empresas_de_admin`,
  `k_piso_cargo`, `REVOGADAS`, `CITACOES`) ficam como estão, salvo o que a decisão 5 renomear.
- Commits em pt-BR no padrão conventional.
- As mudanças do `registry.ts` vão em LINGUAGEM DE OPERADOR e sem nome de cliente: há teste que recusa as duas coisas.
```

## Condição do /goal (mande logo depois do prompt)

```text
/goal npm run lint, npm run test, npm run build, npx tsc --noEmit e npm run contraste limpos; docs/PLAN-F72B.md existe com a tabela das 24 derivada do catalogo dos dois bancos, a prova da equivalencia caso a caso, o censo de chamadores e a regra de substituicao; package.json em 1.85.0; docs/RELATORIO-F72B.md existe com o rollback, o roteiro do Johnny e a tabela de tempo no topo; a ficha F72B reescrita no PLANO-MULTIEMPRESA; e UM destes desfechos: (a) o PR de codigo e o PR de documentacao mergeados com verificar e banco-sem-docker verdes, as migrations 0254 a 0257 aplicadas no ensaio e em producao com a conta a conta emulada e a real (depois de cada lote) com 0 divergencia nos dois bancos, a 0258 aplicada no ensaio e em producao depois do deploy e da janela do pg_stat_statements com delta 0, nenhuma policy citando e_admin, pode_escrever ou papel_atual no catalogo dos dois bancos, as tres funcoes inexistentes nos dois bancos, as 24 na forma da classe, as outras 38 policies e os outros corpos de funcao iguais ao antes, catalogo_policies.sql e catalogo_secdef.sql invertidos e verdes, a trava de mesa verde, o F72B-desfaz.sql idempotente ensaiado no CI antes do F72-desfaz.sql, docs-vivos.test.ts verde, as 13 checagens iguais aos numeros travados, o conferidor com 0 recusadas, o smoke sem falha antes do merge, depois do deploy e depois da 0258, o tempo por rota dentro da regua e a tag v1.85.0 publicada; (b) a main nao estava em v1.84.0 ou havia trabalho aberto: so o PLAN-F72B.md, com o motivo no topo do docs/RELATORIO-F72B.md; (c) a equivalencia nao se sustentou ou a conta a conta divergiu: nada aplicado (ou F72B-desfaz aplicado), PR sem merge, com o caso no topo do docs/RELATORIO-F72B.md; (d) o lock nao veio ou o classificador barrou um apply: os lotes aplicados ficam, PR aberto sem merge, com os comandos que faltam no topo do docs/RELATORIO-F72B.md; (e) sem MCP da Supabase ou sem ensaio: PR aberto sem merge, com o caminho B no topo do docs/RELATORIO-F72B.md; (f) uma checagem, o conferidor, o smoke ou o tempo por rota reprovaram: rollback aplicado (ou o comando no topo), PR sem merge ou correcao pendente, e a causa no topo do docs/RELATORIO-F72B.md; (g) apareceu um chamador real das tres ou a janela nao fechou duas vezes: os lotes mergeados e no ar, a 0258 pendente em producao, com o chamador (sem dado) e o comando no topo do docs/RELATORIO-F72B.md; ou (h) CI ou cota de Actions bloqueados, com a pendencia e o comando no topo do docs/RELATORIO-F72B.md; ou pare apos 8 turnos
```

---

## Como executar

### Pré-voo (uma vez, ~15 minutos)

Esta fase mexe no banco e não muda nada do que alguém vê ou pode fazer. As 24 regras de escrita e de auditoria perdem uma
checagem repetida, a que pergunta "a pessoa tem cargo de admin (ou de escrita) em ALGUMA empresa?". A regra da empresa, que
pergunta "a pessoa é admin (ou operador) DESTA empresa?", já responde a mesma coisa e decide sozinha. Depois disso, as três
funções do "cargo sem empresa" deixam de ter uso e são apagadas, como o `e_dev()` foi na F67. Quem é admin continua
cadastrando, editando e apagando o que já podia; operador e consulta, igual.

O que muda para você como dono do projeto:
- o banco fica sem nenhuma noção de cargo que não seja por empresa;
- o catálogo e uma trava de mesa passam a impedir que essas funções voltem;
- a `MATRIZ`, a `ARQUITETURA.md`, o RUNBOOK e os comentários do código passam a descrever só o cargo por empresa.

Este arquivo já está salvo em `docs/prompts/F72B-pisos-de-cargo-ultracode.md`, **sem commit**. O agente o commita na branch
da fase. O prompt cita os 16 fatos do cabeçalho pelo número, então o arquivo precisa estar lá quando você colar o bloco.

**1. Confira o ensaio.** Se estiver pausado, abra o projeto `estoque-ti-wap-ensaio` no painel da Supabase e clique em
**Restore**. Sem ensaio, nada vai a produção.

**2. Não mexa em contas, vínculos nem empresas durante a run.** Use o sistema normalmente. Os lotes de produção podem ser
aplicados a qualquer hora (10/12-2): cada um espera no máximo 2 segundos pelo lock e desiste se não conseguir. A contração vem
no fim, depois de uma espera de pelo menos 30 minutos com o app novo no ar.

**3. A linha de base e o estado.** No PowerShell, na pasta do projeto:

```powershell
cd C:\Users\victor.matusita\ti-wap-inventory-control   # na outra máquina: C:\Users\yukig\...
git checkout main; git pull
npm ci

# A main em v1.84.0 e a árvore limpa.
git tag --list v1.84.0
git log --oneline -3
git status --short          # só deve aparecer docs/prompts/F72B-pisos-de-cargo-ultracode.md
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
  `apply_migration`, `list_migrations`, `get_advisors`, `get_logs`, `list_edge_functions` e `generate_typescript_types` estão
  ligadas;
- `/memory` lista o `CLAUDE.md` do projeto;
- a cota de Actions em github.com/settings/billing tem folga: são dois PRs, e esta fase mexe em muitos roteiros.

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

**Onde o classificador de segurança pode barrar:** os `apply_migration` em produção (os quatro lotes e, principalmente, o
`drop` da `0258`), os blocos da conta a conta com claims, o merge na `main`, o push da tag e o disparo da Parte B. Se barrar, o
agente registra, segue no resto e põe o comando no topo do relatório. Se for o `drop`, você o roda pelo SQL do painel, com o
texto exato do arquivo, só depois de conferir no relatório que a janela fechou com Δ = 0.

**Custo.** O banco é o caminho crítico e fica com o Opus: a prova, o censo de chamadores, os lotes, a contração, o rollback e
os applies. Os censos vão em haiku. A parte mais pesada desta fase é a reescrita dos roteiros e do injetor que chamavam as
três: vai em sonnet, um subagente por roteiro grande, em paralelo, com a regra de substituição escrita antes. A revisão
adversarial é uma rodada só, com um cético opus só para os achados críticos e altos. A parte lenta: os oito ciclos de lote
(quatro em cada banco) e a espera de pelo menos 30 minutos da janela antes do `drop` em produção.

**CLI, se preferir o terminal:**

```powershell
'{"ultracode": true}' | Set-Content -Encoding ascii $HOME\ultracode.json   # uma vez, fora do repositório (já existe se você usou na F72)
claude --model opus --effort high --settings $HOME\ultracode.json --permission-mode auto -n f72b
# Em versão anterior à v2.1.284, troque "--effort high --settings ..." por "--effort ultracode".
# Cole o prompt e depois a linha do /goal.
```

### Enquanto roda

```powershell
& "C:\Program Files\GitHub CLI\gh.exe" run watch
& "C:\Program Files\GitHub CLI\gh.exe" run view --log-failed
```

Cinco momentos para acompanhar:

1. **O plano.** `docs/PLAN-F72B.md` com a tabela das 24, a prova caso a caso, o censo de chamadores ("ninguém, fora de
   comentário") e a regra de substituição. Se aparecer um nome, um e-mail ou um id em `docs/f72b-evidencias/`, interrompa a
   sessão.
2. **A conta a conta emulada.** Nos dois bancos, antes de qualquer apply: 0 divergência. Se der diferente de zero, a run para
   sozinha antes de aplicar.
3. **Os lotes.** Quatro no ensaio (mais a `0258`), depois quatro em produção, cada um com a conta a conta real.
4. **O deploy.** `/api/saude` em `1.85.0` e o smoke limpo.
5. **A janela e o `drop`.** Pelo menos 30 minutos depois do deploy, o Δ = 0 e a `0258` em produção. É o último passo de banco.

### Ao voltar

1. **Entre e use o sistema.** Abra Ativos, Movimentações, Itens e um relatório, e faça uma escrita que você faria de qualquer
   jeito (uma anotação, um colaborador, um tipo de item). Tudo igual a ontem.
2. `git diff v1.84.0 v1.85.0 --stat`. Devem aparecer:
   - `supabase/migrations/0254_*` a `0258_*`, `supabase/migrations.lock.json`, `supabase/rollback/F72B-desfaz.sql`,
     `supabase/tests/f72b_rollback.sql`, `catalogo_policies.sql`, `catalogo_secdef.sql` e os roteiros do censo;
   - a trava de mesa; `scripts/perf/conta-a-conta.*`; `scripts/db/mutacoes.*`; `scripts/docs/docs-vivos.test.ts`;
   - `src/lib/supabase/rpc.ts`, `src/lib/types/database.ts` (só as três funções a menos), os testes e os arquivos de `src/`
     com comentário trocado;
   - `src/lib/versoes/registry.ts`, `package.json`, `CHANGELOG.md`; os `CLAUDE.md` de `supabase/` e `src/lib/auth/`;
   - `docs/**`: a MATRIZ, a `ARQUITETURA.md`, o RUNBOOK, o plano, a ata, o índice gerado, o `PLAN-F72B.md`, o relatório e as
     evidências.

   **Não** devem aparecer:
   - migration antiga alterada; outra função criada ou recriada; policy fora das 24;
   - token executável mudado num arquivo de `src/` que só teve comentário trocado;
   - `.github/workflows/**`; o meio de `docs/DECISOES.md`; um `RELATORIO-F*` ou `PLAN-F*` antigo; uma ordem antiga em
     `docs/prompts/`;
   - `AGENTS.md`; um número que SUBIU em `scripts/smoke/linha-de-base.json`; mudança de dependência no `package-lock.json`.
3. Rode você mesmo `npm run test` uma vez.
4. Veio errado de forma ampla? **Regra dos 2 strikes:** depois de duas correções falhas, peça um prompt novo com o aprendizado
   e rode em sessão limpa.

---

## Suposições que fiz

1. **Suas três escolhas de hoje viraram as decisões 10/12-4 a 10/12-6**, continuando a numeração da F72 no mesmo dia.
2. **A pergunta 5 da ficha foi respondida por medição:** `public.empresas` não tem coluna de situação nem de arquivamento. O
   agente remede.
3. **Nada chama as três hoje, fora de comentário.** Medi no catálogo vivo dos dois bancos e no `pg_stat_statements` de
   produção (0 chamadas de `authenticated`, `anon` e `service_role` desde 09/07). Três guardas (`guarda_acervo`,
   `membros_guarda_dev`, `profiles_guarda_dev`) citam `e_admin()` só em comentário de corpo, e o censo da F72 não as tinha
   visto. Elas ficam como estão: recriar gatilho só para trocar comentário seria risco sem retorno. O agente refaz o censo,
   incluindo Edge Functions e jobs.
4. **Quatro lotes `0254`–`0257` + a contração `0258`**, pelas famílias da F66 e pelo "até 4 tabelas por lote" da F72, do menos
   usado ao mais quente. O agente pode recompor com motivo escrito.
5. **A contração vai no mesmo PR, aplicada em produção por último**, como a `0193` da F67: o CI e o ensaio a rodam na ordem da
   cadeia, e em produção ela espera o deploy e a janela. Entre o merge e o `drop`, a `0258` aparece como pendente na sonda de
   deriva. É esperado e dura menos de uma hora.
6. **O `F72B-desfaz.sql` recria as três antes de devolver o piso**, porque o `F72-desfaz.sql` depende de `papel_atual()`.
   Por isso ele é o primeiro da cadeia.
7. **O espelho TS (`eAdmin`, `podeEscrever` em `papeis.ts`) fica**: é o cargo da navegação, e nada nele chama o banco. Só o
   comentário muda.
8. **Depois da `0258`, a conta a conta real não roda mais**, porque o texto de antes chama `e_admin()`. A prova depois do
   `drop` é o catálogo, o smoke, o conferidor e as 13 checagens.
9. **O próximo prompt depois desta fase é o da F73** (o piloto), que tem os pré-requisitos de custo (Supabase Pro, SMTP próprio)
   que são decisão sua.
