# RELATÓRIO F71 — Os documentos alcançam o sistema (v1.83.0)

*09/12/2026 · ordem: [`docs/prompts/F71-documentos-alcancam-o-sistema-ultracode.md`](prompts/F71-documentos-alcancam-o-sistema-ultracode.md)
· plano: [`PLAN-F71.md`](PLAN-F71.md) · ata: [`DECISOES.md`](DECISOES.md) (2026-12-09 · F71 (v1.83.0)) · branch
`f71-documentos-alcancam-o-sistema` · PR de código [#120](https://github.com/vmatusita/ti-wap-inventory-control/pull/120) ·
migration `0248` (ADITIVA, sem contração) · evidências: [`f71-evidencias/`](f71-evidencias/).*

> **Estado: ENTREGUE em 09/12, v1.83.0 no ar** (`/api/saude`: `1.83.0` · `5b70d18` · ok, às 16:16:56). A `0248` está
> aplicada e provada nos dois bancos. Não há contração. A tag `v1.83.0` vai no merge do PR de documentação que traz este fecho.
> - **O código:** congelado em `f5cf1055`. CI verde em `50d82a23` (o código congelado + docs), run 48377732017, com
>   `verificar` e `banco-sem-docker` verdes.
> - **O ensaio** (15:43–15:56): o "antes" refeito, o apply (ledger 15:54:02), o catálogo igual ao do arquivo, nada fora da fase
>   mudou (funções e policies byte a byte), a prova viva e a fixture desfeita como o esperado, as contagens e as 13 checagens
>   iguais, os advisors 58 → 59 pelo desenho, o conferidor com 0 recusadas.
> - **Produção** (15:57–16:00): o smoke novo contra o app de ANTES (15:40:55, 0 falha), o "antes" refeito, o apply (ledger
>   15:58:00) com a paridade de catálogo com o ensaio, a prova viva com as claims de cada administrador ativo da WAP e de cada
>   conta da plataforma (todas recebem "a lista inteira"), as 13 checagens nos números travados, os tipos do bloco novo, o
>   smoke com 0 falha e o conferidor com 277 pontos e 0 recusadas.
> - **O merge e o deploy:** o merge normal do #120 às 16:15:42 (`5b70d18c`), com o CI do último commit verde (`0cf3a883`,
>   run 48382026991) e o estado CLEAN. Depois do deploy, em série:
>   - o smoke da `main`, sem flag: 117 OK · 1 aviso (o do kit) · 0 falha, com o marcador de julho em `/versoes` (a WAP vê a
>     lista inteira) e sem a frase da lista filtrada;
>   - o tempo dentro da régua na primeira medida: a mediana dos p50 logados foi de 444,1 para 456,0 ms (razão 1,027; teto 1,15),
>     com 0 rotas acima do teto;
>   - a Parte B (run 48384704638): igual à de depois da F70C (run 48342504694), linha a linha, com uma única diferença:
>     a deriva termina na `0248`, sem pendente. O vermelho é pelos mesmos 2 achados do #84.
> - **Nenhum rollback nesta run.** Nenhuma função de escrita rodou em produção.

A fase põe os documentos em dia com o sistema que existe desde a F67–F70C, e entrega uma mudança visível:
- **Versões por empresa.** A tela Versões passa a perguntar ao banco a partir de quando a empresa vê o que mudou. A WAP, que é a
  empresa de origem, continua vendo a lista inteira (julho de 2026 incluído); a plataforma vê tudo sem perguntar; uma empresa
  criada depois verá só o que foi publicado a partir do dia em que foi criada, com a frase "A lista começa em …".
- **A ajuda.** Ganha a prosa de "Tirar da empresa" (e a diferença para "Desativar") e da aba "Domínios"; os finais de e-mail
  aceitos apontam para a aba, sem lista fixa; "WAP" como nome da empresa sai do texto (os exemplos de patrimônio ficam).
- **Os documentos vivos.** A spec vira v2.0 com a camada de empresa, a `PLANEJAMENTO.md` e a `ARQUITETURA.md` valem pelo que
  está vivo nelas, o `docs/README.md` é reclassificado, a ata ganha um índice gerado, e o `CLAUDE.md` da raiz fica menor e
  verdadeiro. Três travas novas impedem que voltem a mentir (`docs-vivos`, `claude-md-mapa`, `indice-decisoes`).
- **O espelho TS dos domínios da WAP** sai do repositório; a trava passa a exigir a ausência dele.

**Para a WAP, nada muda além do declarado:**
- Versões mostra as mesmas entradas de ontem, mais a `1.83.0`;
- as 13 checagens, as policies (62, `4b479600…`) e as 145 funções de antes não mudaram (md5 byte a byte nos dois bancos);
- o conferidor continua com 0 recusadas e o smoke com 0 falha.

---

# 1. O ROTEIRO DO JOHNNY — o que ficou com você

## 1.1 A sua conferência

1. **Entre com a conta do dia a dia e abra Versões** (o badge da versão, no rodapé da barra lateral). A lista é a de ontem,
   inteira, mais a `1.83.0` no topo; role até o fim e veja as entradas de julho de 2026. Não aparece a frase "A lista começa
   em …" (ela só existe para uma empresa criada depois da WAP). Como suporte do sistema você também vê tudo: a plataforma não
   pergunta ao banco.
2. **Abra a Ajuda › "Operadores e senhas de acesso"** (`/ajuda/usuarios-e-senhas`): a seção "Tirar uma pessoa da
   empresa", a diferença para "Desativar", e a aba "Domínios". **Abra "Quem acessa o quê"** (`/ajuda/acesso-e-sessoes`):
   os finais de e-mail aceitos apontam para a aba "Domínios", sem lista fixa. Nenhuma
   página da ajuda diz "WAP" como nome da empresa; os exemplos de patrimônio (`WAP0001234`) continuam.
3. **Abra o `CLAUDE.md` da raiz.** Ele é menor que antes (14.298 → 14.220 bytes), as regras têm a mesma numeração, e o modelo
   de acesso aponta para o `ADR-002` e a `ARQUITETURA.md` §4. **Abra a `docs/ESPECIFICACAO.md`**: v2.0 · 09/12/2026, com o
   "Como ler" no topo e o §3 da camada de empresa.
4. **Abra o `docs/README.md`**: os documentos vivos primeiro, depois as ADRs, os planos, os registros datados, o catálogo, a
   exploração e o histórico. **E o `docs/DECISOES-INDICE.md`**: uma linha por entrada da ata, gerado.
5. **Abra `/api/saude`**: `1.83.0` e o commit do merge. **No dia seguinte**, confira a execução agendada da Parte B do
   `saude.yml`: a deriva sem pendente (a `0248` como a mais nova no ledger) e as 13 checagens nos números travados
   (`backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 · detentor_em_estado_sem_dono 1`, as outras 0). A
   Parte B segue vermelha pelos 2 achados de dados do #84, como antes da fase.
6. **`git diff v1.82.0 v1.83.0 --stat`**.
   - **Devem aparecer:** `supabase/migrations/0248_versoes_por_empresa.sql` com o `migrations.lock.json`;
     `supabase/rollback/F71-desfaz.sql`; os roteiros `versoes_por_empresa.sql`, `f71_rollback.sql` e os rollbacks/catálogos
     com a linha F71; `src/lib/versoes/**`, `src/lib/queries/versoes.ts`, `src/lib/queries/formas/**`,
     `src/app/(app)/versoes/page.tsx`, `src/lib/ajuda/**`, `src/lib/auth/**` (o espelho apagado), `src/lib/identidade/sem-sigla.test.ts`,
     `src/lib/validators/**`, `src/lib/supabase/rpc.ts`, `src/lib/types/database.ts`; `scripts/docs/**`, `scripts/db/**`,
     `scripts/smoke/smoke-prod.mjs`, `scripts/perf/medir.mjs`, `scripts/design/**`; o `CLAUDE.md` da raiz e os aninhados;
     `package.json`, `CHANGELOG.md`; `docs/**`.
   - **Não devem aparecer:** migration antiga alterada, texto de policy, `.github/workflows/**`, `AGENTS.md`,
     `scripts/smoke/linha-de-base.json` com número maior, `package-lock.json`, entrada antiga do registry.
7. **Abra [`f71-evidencias/`](f71-evidencias/)**: `antes/` (o "antes" dos dois bancos, a régua, o tempo e as fotos),
   `A-censo/` (os censos), `B-travas/` (os vermelhos), `E-injetor/` e `E-rollback/` (a mesa), `F-docs/` (a fonte de cada
   afirmação dos documentos), `depois/` (as fotos), `G-ensaio/` e `G-producao/` (o apply, as provas, o smoke e o conferidor) e
   `H-sabotagens/` (as 21 sabotagens).

## 1.2 O rollback, se precisar

**O app PRIMEIRO** (RUNBOOK-BANCO, Anexo F71; ensaiado no CI em `supabase/tests/f71_rollback.sql` e nos roteiros de rollback
F62 a F70C, todos com o `F71-desfaz.sql` abrindo a cadeia):

1. **O revert do PR de código e o deploy:** `git revert -m 1 <merge do #120>`, um PR com o revert e o merge normal. A Vercel
   publica a `1.82.0`. Confira `/api/saude`. O app velho não chama a função nova.
2. **Só depois, o banco:** o conteúdo EXATO de [`supabase/rollback/F71-desfaz.sql`](../supabase/rollback/F71-desfaz.sql)
   pelo SQL do painel (ou o `execute_sql`), primeiro no ensaio e depois em produção. Ele derruba a função (`drop function if
   exists`), é idempotente e só mexe no catálogo. Rodá-lo com o app novo no ar faria a página Versões falhar fechada (ela
   chama a função para quem não é a plataforma).
   - Se for preciso descer mais (F70C), o `F71-desfaz.sql` vem ANTES do `F70C-desfaz.sql`, nunca depois.
3. **Os documentos não precisam de rollback:** são texto; o revert do PR os devolve junto.

## 1.3 As pendências que continuam suas (das fases anteriores)

- o cadastro público ligado nos dois projetos (antes da F73);
- as senhas dos gestores no formato antigo;
- `VIEW_SESSION_SECRET` na Vercel (o repositório não a usa desde a F68B);
- as issues #103 e #84 (a Parte B segue vermelha pelos dados do #84; a Parte A, pela sonda sem as duas variáveis
  `SMOKE_SUPABASE_*` no ambiente do workflow — o #103, que esta fase não toca);
- a 14ª checagem (F70C, 1.0): no alarme ou não, decisão sua.

O passo a passo de cada uma está nos relatórios da F68B, da F69 e da F70C.

## 1.4 Lembretes

- O próximo prompt é o da **F72** (o piso: o texto das policies por empresa).
- O diagnóstico do **#84** continua como entrega avulsa.
- O **seed com duas empresas** (16/11-4) continua no backlog.
- **As perguntas 5 e 7 da spec** (o termo assinado em PDF e o segundo administrador) viraram os itens 12 e 13 do §10 do
  `PLANO-MULTIEMPRESA.md`; a resposta, quando vier, é uma ata.


---

# 2. A tabela de tempo

Horário de Brasília. Os horários com segundos são da saída do `date`, do ledger ou do `now()` das consultas. Os de minuto vêm
do commit, do arquivo de evidência ou do run do CI.

| Frente / passo | Início | Fim |
|---|---|---|
| A ordem colada, a branch e o estado da `main` (`v1.82.0`, `ca5e9ae3`); a ordem commitada (`af63a3f5`) | 13:30 | 13:50 |
| Frente A: os 18 fatos remedidos (13:30–14:40), a régua escrita (13:56:28) antes do tempo "antes" (13:56:37–13:58:58), o "antes" nos dois bancos (13:59–14:00), o PLAN (`a0caa9a0`) | 13:30 | 14:19 |
| As três rotas no `medir.mjs` (antes do "antes") e a prévia estática com as fotos "antes" (`2a3c9bbc`) | 13:50 | 14:19 |
| Frente B: as travas vermelhas (`f21d08eb`, [`B-travas/`](f71-evidencias/B-travas/)) | 14:19 | 14:33 |
| Frente C: a `0248`, os catálogos, o `F71-desfaz.sql` e a cadeia de rollbacks, o injetor na mesa PGlite (`01a4ae04`, `9f35f4ca`, `0efc5d09`; [`E-injetor/`](f71-evidencias/E-injetor/) 14:41) | 14:33 | 14:43 |
| Frente D: a porta, a forma e os tipos, a página Versões, a ajuda, o espelho fora, as fotos do "depois" (`f7ab8cc7`, `97538ebc`, `6798560c`, `944d3772`) | 14:43 | 14:57 |
| O `CLAUDE.md` da raiz e os aninhados, a ata e o índice gerado, a versão `1.83.0` (`ea9b8bb0`, `e81a77db`, `843819d5`) | 14:57 | 15:13 |
| O marcador do smoke de Versões (`ff31aa1a`), a revisão adversarial pelo SHA `ff31aa1a`, o lint sem aviso (`1d9f0eb5`) | 15:13 | 15:22 |
| Frente F: a spec v2.0, a `PLANEJAMENTO.md`, a `ARQUITETURA.md`, a MATRIZ, o RUNBOOK e a ficha, o `docs/README.md`, as ADRs, a stack, as citações contadas (`a5aa977a` … `41873c9d`) | 15:22 | 15:30 |
| As correções da revisão (`970293b9`, `f1a969bb`, `a965a160`), a suíte completa na mesa, a 1ª rodada das 21 sabotagens (`bad8055d`) | 15:30 | 15:38 |
| O 1º congelamento (`a965a160`), os instrumentos da Frente G, o smoke novo contra o app de ANTES (15:40:55: 0 falha) (`a87036ac`); o push e o CI cancelado pelo push seguinte | 15:38 | 15:43 |
| O teto do `CLAUDE.md` de volta ao medido (`f5cf1055`), o SHA recongelado e a ata (m) (`c9c36bbb`, `50d82a23`); um CI cancelado | 15:43 | 15:45 |
| O CI sobre `50d82a23` (= o código congelado `f5cf1055` + docs): verde, run 48377732017 | 15:45 | 15:53 |
| A 2ª rodada das 21 sabotagens, contra o estado final (`05464215`) | 15:46 | 15:48 |
| O ENSAIO: o "antes" (15:43:55–15:43:57, refeito 15:53:47), o apply (ledger 15:54:02), o catálogo (15:54:09–15:54:43), a prova viva (15:55:03), a fixture (15:55:2x) e as contagens (15:55:40), as checagens (15:55:41), os advisors, o conferidor (15:55:50–15:56:20) | 15:43 | 15:56 |
| PRODUÇÃO: o "antes" refeito (15:57:19–15:57:27), o apply (ledger 15:58:00), o catálogo e a paridade (15:58:11–15:58:16), a prova viva (15:58:38), as checagens e os advisors (15:58:45–15:58:46), os tipos | 15:57 | 15:58 |
| PRODUÇÃO: o smoke (15:59:03–15:59:45) e depois o conferidor (15:59:49–16:00:42), em série | 15:59 | 16:00 |
| A evidência do apply (`65579663`), este relatório, o push e o #120 fora de rascunho | 16:01 | 16:05 |
| O fecho da ata até o merge (`0cf3a883`; o CI sobre `519be473` cancelado pelo push dele) e o CI sobre `0cf3a883`: verde, run 48382026991 | 16:06 | 16:15 |
| O merge normal do #120 (`date` 16:15:38; `5b70d18c` às 16:15:42) e o deploy (`/api/saude` `1.83.0` · `5b70d18` às 16:16:56) | 16:15 | 16:16 |
| O smoke sem a flag, da `main` (`date` 16:17:03–16:17:52: 0 falha) e depois o tempo por rota (`date` 16:18:03–16:20:22: dentro da régua), em série | 16:17 | 16:20 |
| A Parte B disparada à mão (`date` 16:20:26; run 48384704638) | 16:20 | 16:22 |
| A evidência do pós-deploy, a ficha, os índices, as células da MATRIZ, o fecho deste relatório e o PR de documentação | 16:16 | o horário do merge está no PR |
| O PR de documentação, o CI, o merge normal e a tag anotada `v1.83.0` no commit do merge | — | no PR de documentação |

**Quantas vezes:**
- **a suíte completa na mesa:** depois da implementação e de novo depois das correções da revisão (355 arquivos, 10.662 casos,
  lint, typecheck e `next build`);
- **o CI na branch do código:** 5 runs — `a87036ac`, `c9c36bbb` e `519be473` cancelados pelo push seguinte; `50d82a23` e
  `0cf3a883` verdes;
- **depois:** o CI do PR de documentação e a Parte B disparada uma vez;
- **a mesa PGlite:** a cadeia até a `0248`, os 20 roteiros de rollback e catálogo (184 asserções) e as duas mutações da fase;
- **as sabotagens:** duas rodadas inteiras (§10.1).

---

# 3. O que mudou, por arquivo e por quê

| Arquivo(s) | O que mudou | Por quê |
|---|---|---|
| `supabase/migrations/0248_versoes_por_empresa.sql` + `migrations.lock.json` | a função `versoes_visiveis_desde(p_empresa uuid) returns date`: `security definer`, `stable`, `search_path = ''`, a guarda `papel_na_empresa` (42501) ANTES de ler, nulo para a empresa de origem (menor `created_at`, empate pelo id), o dia civil de São Paulo para as outras; EXECUTE só de `authenticated`; `notify pgrst` | decisão 1 (09/12-5): `empresas` não tem leitura pela API e a WAP foi criada em 22/09, depois de 103 entradas — a data crua esconderia dela julho a setembro |
| `supabase/rollback/F71-desfaz.sql` | o `drop function if exists` (idempotente) | critério 13 |
| `supabase/tests/versoes_por_empresa.sql` | o roteiro novo: duas empresas fictícias, a origem, a nova, a plataforma, o desativado, o tirado, o sem sessão, a empresa nula e a inexistente, o fuso (23h30 de São Paulo), o empate de `created_at` | as tabelas-verdade da decisão 1, no Postgres do CI |
| `supabase/tests/f71_rollback.sql`, `f62`…`f70c_rollback.sql` | o ensaio do `F71-desfaz.sql` (antes/depois do catálogo, idempotência, reaplicar a `0248`); o `F71-desfaz.sql` abrindo cada cadeia, antes do `F70C-desfaz.sql` | a ordem de rollback (PLAN §6) |
| `supabase/tests/catalogo_secdef.sql`, `definer_sem_tenant.sql`, `integridade_tenant.sql`, `dominios_login.sql` | 91 → 92 `security definer` (o conjunto `anon` continua 2); a função nova em `k_escopo_ok` e nas listas da L4; a citação do espelho que saiu | o censo exato de funções |
| `scripts/db/mutacoes.mjs`, `mutacoes.test.mts` | duas mutações da `0248` (M1 sem a guarda, M2 a origem recebendo a data); teto 243 → 245 | decisão 14, critério 14 |
| `scripts/db/diff-tipos.test.mts`, `src/lib/types/database.ts` | funções 132 → 133; só o bloco da função nova | o gate de deriva |
| `src/lib/supabase/rpc.ts`, `src/lib/queries/formas/versoes.ts`, `formas/catalogo.ts` | a leitura na porta única, com forma Zod estrita (`AAAA-MM-DD` ou nulo); a função em `ESCALARES_ANULAVEIS` | decisão 2 |
| `src/lib/versoes/visiveis.ts` (+ teste) | o filtro puro (texto `AAAA-MM-DD`, inclusivo, sem `new Date()`), a plataforma e o nulo devolvendo a mesma lista; as frases da tela ("A lista começa em …", o estado vazio) | decisões 2 e 3 |
| `src/lib/queries/versoes.ts` | lê a data pela porta e FALHA FECHADO (lança; nunca "tudo" nem "nada" calado) | decisão 2 |
| `src/app/(app)/versoes/page.tsx` | a página por empresa: a plataforma sem perguntar ao banco, os demais pela função; a frase do topo e o estado vazio | decisões 2 e 3 |
| `src/lib/versoes/registry.ts`, `registry.test.ts`, `package.json`, `CHANGELOG.md` | `1.83.0`; a linguagem neutra travada acima da `1.82.0` (a sigla em qualquer caixa, os nomes de filial do censo) | regra 8; decisões 4 e 15 |
| `src/lib/versoes/smoke-versoes.test.ts` | a trava de mesa do marcador do smoke de Versões (o presente é título de julho; o ausente é frase da tela nova e não está em entrada nenhuma) | a revisão adversarial (ata (k)) |
| `scripts/smoke/smoke-prod.mjs` | `/versoes`: o marcador de julho ("Fundação: …") e o ausente "esta empresa começou a usar o sistema" | Frente G.8: a origem vê tudo, provado no app no ar |
| `src/lib/ajuda/conteudo/usuarios-e-senhas.ts`, `acesso-e-sessoes.ts`, `versoes-do-sistema.ts` e mais 11 páginas | a prosa de "Tirar da empresa" (a diferença para "Desativar"), a aba "Domínios", os domínios apontando para a aba; "WAP" como nome da empresa fora; Versões por empresa; os exemplos de patrimônio ficam | decisão 12 (09/12-6) |
| `src/lib/ajuda/sem-empresa.test.ts` (novo), `comecar`/`gestao`/`referencia`/`versoes-do-sistema.test.ts` | a trava contada da ajuda sem o nome da empresa; cada asserção trocada por uma mais forte (§4.2) | critério 6 |
| `src/lib/identidade/sem-sigla.test.ts` | `PERMANENTES` 3 → 2; a isenção da ajuda inteira saiu (a ajuda passa pela `sem-empresa.test.ts`) | decisões 12 e 13 |
| `src/lib/auth/dominios-email.ts` e `dominios-email.test.ts` (apagados), `espelho-dominios.test.ts`, `dominios-texto.ts`, `src/lib/validators/dominios-sql.test.ts` | o espelho TS dos domínios da WAP sai; a trava passa a exigir a AUSÊNCIA dele; os casos do teste apagado migram para o teste do texto (ata (a)) | decisão 13 |
| `src/lib/auth/papeis.ts`, `src/lib/auditoria.ts`, `src/lib/supabase/proxy.ts` | só comentário: o ponteiro para o que mudou de lugar | o censo das frases velhas |
| `src/lib/validators/rollback-f67b` … `rollback-f70c.test.ts`, `rollback-f71.test.ts` (novo) | a cadeia com o `F71-desfaz.sql`; o `F71-desfaz.sql` exato | critério 13 |
| `src/lib/itens/migrations-f38.test.ts` | a `0248` na lista do que não toca as intocáveis | o censo da trava |
| `scripts/docs/docs-vivos.test.ts` (novo) | a lista de vivos tirada do `docs/README.md`, as 13 frases revogadas com a migration que as revogou, as 17 citações históricas CONTADAS, o mínimo de vivos e de ADRs | decisão 11, critério 9 |
| `scripts/docs/claude-md-mapa.test.ts` (novo), `aninhados.ts` | o mapa e os aninhados do `CLAUDE.md` contra o disco; o teto 14.220 | decisão 10, critério 7 |
| `scripts/docs/indice-decisoes.mjs` + teste (novos), `docs/DECISOES-INDICE.md` (gerado) | o índice da ata, uma linha por entrada, gerado e travado | decisão 9, critério 10 |
| `scripts/perf/medir.mjs` | `/versoes`, `/ajuda/usuarios-e-senhas` e `/ajuda/acesso-e-sessoes` acrescentadas ANTES do "antes" | a régua de tempo |
| `scripts/design/previa-f71.tsx`, `duble-*-f71.ts`, `tsconfig.previa-f71.json` | a prévia estática (Versões nas quatro situações, as quatro páginas de ajuda), com dublês fictícios | as fotos antes × depois, sem banco |
| `CLAUDE.md` da raiz | reescrito: o modelo por empresa com ponteiros (`ADR-002`, `ARQUITETURA.md` §4), a porta pública, o fim do default de `empresa_id`, o mapa batendo com o disco, a stack como ela é; 14.298 → 14.220 bytes; numeração das regras igual | decisão 10 (09/12-7) |
| `src/lib/versoes/CLAUDE.md`, `src/lib/auth/CLAUDE.md`, `src/lib/ajuda/CLAUDE.md`, `src/lib/itens/CLAUDE.md`, `src/components/layout/CLAUDE.md` | a regra no lugar (quem vê cada versão; o espelho que saiu; a ajuda sem nome de empresa; o visualizador) | ata (c), (d) |
| `docs/ESPECIFICACAO.md` | v2.0 · 09/12/2026: o "Como ler", o §3 da camada de empresa (o que existe e o que ainda não), as seções emendadas no lugar, sem o cabeçalho F59 e sem "nenhum código gerado ainda" | decisão 5, critério 8 |
| `docs/PLANEJAMENTO.md`, `docs/ARQUITETURA.md` | o que vale hoje em cada uma; a porta pública sem client administrativo; o §10 com as linhas novas | decisões 6 e 7 |
| `docs/README.md` | reclassificado (vivos, ADRs, planos, registros datados, catálogo, exploração, histórico), sem link perdido (conferido por script) | decisão 8, critério 11 |
| `docs/ADR-001/002/003` (cabeçalho), `docs/prompts/README.md` | o estado de hoje no cabeçalho, sem reescrever o corpo; a linha da F71 | o censo das frases revogadas |
| `docs/PLANO-MULTIEMPRESA.md`, `docs/MATRIZ-REGRAS.md`, `docs/RUNBOOK-BANCO.md` | a ficha F71, o §10 (itens 2 e 4 respondidos, 12 e 13 novos), as notas F72/F73; a emenda F71 (R-ACC-216 a 222); o Anexo F71 | critério 12 |
| `docs/PLAN-F71.md`, `docs/DECISOES.md`, `docs/f71-evidencias/**` | o plano, a ata, as evidências | critérios 2, 3, 17 |


---

# 4. Os números MEDIDOS × a ficha

## 4.1 As divergências

A tabela dos 18 fatos remedidos (13:30–14:40) está no PLAN §1, e os desvios em relação ao texto da ordem estão no PLAN §0 (a a
j), cada um com o que a fase fez. Os que mudaram o trabalho:
1. **"Não precisa de migration"** não se sustentou (fato 11): `empresas` é deny-all para a API e a WAP foi criada em 22/09/2026,
   depois de 103 entradas do registry. A escolha do Johnny (09/12-5) não mudou; mudou o mecanismo: a `0248` e a regra da
   origem (decisão 1).
2. **A guarda proposta** (`empresas_do_membro()`) seria recusada pela asserção 4 de `definer_sem_tenant.sql`, que só aceita as
   cinco primitivas por empresa (desvio f). A guarda é `papel_na_empresa(p_empresa) is null → 42501`; nenhum catálogo afrouxou.
3. **O rótulo da ajuda** "É operador da WAP? Entrar com sua conta" não existe na tela, e a asserção que o conferia lia a
   própria ajuda (circular, desvio d). A asserção nova lê o fonte da tela (§4.2).
4. **As contagens da ordem:** o registry tem 124 entradas (não 125), a ata 584 cabeçalhos datados (não ~587), `src/lib` 26
   diretórios de topo (não 25) e o banco 6 filiais (não 5). Nenhuma mudou uma decisão; a das filiais saiu do `CLAUDE.md`.
5. **O "antes" da mesa** (fato 17): a linha de base é o CI da F70C, que a ordem citou (348 arquivos, 10.544 casos, 85 roteiros e
   1.746 asserções, injetor 243/243).

E os pontos em que a execução diverge do texto da ordem, cada um com o motivo na ata:
- **O SHA congelado andou uma vez** (ata (m)): de `a965a160` para `f5cf1055`, pelo teto do `CLAUDE.md` (o 1º congelamento
  tinha subido o teto para 14.269 bytes, e a ordem proíbe subir o teto; o arquivo voltou a 14.220). O ensaio e produção foram
  aplicados DEPOIS do recongelamento, com o CI verde sobre ele.
- **O md5 do comentário anotado no instrumento** (`6f0397bd…`/448) era uma conta local errada; o do banco (`08df08ad…`/447) é o
  do arquivo, recalculado às 15:54. Corrigido em `instrumentos.sql` e declarado na evidência do ensaio.
- **O conferidor no ensaio** tem 4 reprovados, os MESMOS 4 da F70C no ensaio, todos de ambiente (§9).

Números que a ficha previa e os bancos confirmaram:
- funções em `public`: 145 → **146**; `security definer`: 91 → **92** (nos dois bancos);
- `authenticated_security_definer_function_executable`: 58 → **59**, a função nova, pelo desenho;
- policies: 62, `4b479600…`, iguais; `anon`: as 2 portas;
- o teto do injetor: 243 → **245**; o `db:types:diff`: 132 → **133** funções.

## 4.2 As asserções trocadas (cada uma declarada, nenhuma afrouxada)

A ordem proíbe afrouxar asserção sem trocá-la por uma mais forte, e manda declarar toda asserção existente que mudou. Esta é a
lista inteira, medida por `git diff origin/main -U0` nos arquivos de teste e roteiros (as linhas `-`):

| Arquivo | A asserção de antes | O que ficou no lugar | Por que é mais forte (ou por que mudou) |
|---|---|---|---|
| `ajuda/conteudo/comecar.test.ts` | "deriva a lista de domínios da constante, nunca digitada" (a ajuda cita `DOMINIOS_TEXTO`, sem `@wap.ind.br`) | "aponta a lista de domínios para a aba "Domínios" da tela, nunca a digita": cita a aba e o caminho, proíbe importar o espelho e QUALQUER domínio de login na fonte, e prende o rótulo `'Domínios'` ao componente real `abas-usuarios.tsx` | o espelho saiu (decisão 13); a nova prende o texto à tela real e proíbe os três domínios, não só um |
| `ajuda/conteudo/comecar.test.ts` | o rodapé da tela de senha incluía "É operador da WAP? Entrar com sua conta", conferido contra a PRÓPRIA ajuda (circular) | "cita a tela de senha com os rótulos REAIS dela": cada rótulo tem de existir em `acesso-form.tsx` E na ajuda | a frase não existia na tela; a nova não é circular (PLAN-F71 desvio (d)) |
| `ajuda/conteudo/gestao.test.ts` | `contem('usuarios-e-senhas', DOMINIOS_TEXTO)` (duas vezes: o convite e "não inventa auto-cadastro") | a mensagem real de domínio recusado (as duas metades de `msgDominioNaoAceito`) na página; "só os domínios da empresa entram, e a lista está na aba Domínios", sem nenhum domínio da WAP; e o bloco novo "Tirar da empresa e a aba Domínios (F71)": rótulos reais de Tirar/Desativar/Reativar/convite na fonte da tela, a diferença entre Desativar e Tirar, as três abas reais | a lista fixa da WAP saiu da ajuda (09/12-6); a nova amarra a ajuda aos rótulos e à mensagem do código |
| `ajuda/conteudo/referencia.test.ts` | `expect(t).toContain(normalizarBusca(DOMINIOS_TEXTO))` e `expect(c).toContain(DOMINIOS_TEXTO)` | "Domínios de e-mail aceitos no convite" e "aba "Domínios"" no texto; as duas metades da mensagem real `msgDominioNaoAceito`; nenhum domínio de login | idem |
| `auth/espelho-dominios.test.ts` | "nenhum arquivo de src/ fora da ajuda e dos testes importa `@/lib/auth/dominios-email`"; "a WAP: o texto de hoje, byte a byte (o espelho deriva da mesma função)" | o espelho **não existe**; NENHUM arquivo de `src/` (teste incluído) o importa; nenhum literal de domínio de login real fora de uma lista CONTADA e exata; o texto da WAP byte a byte a partir da lista na ordem da `0244`; casamento e recusa (sufixo parecido, vizinho, no meio, subdomínio) | decisão 13: a ausência é travada, não só o uso |
| `auth/dominios-email.test.ts` (apagado) | os casos de casamento do espelho | migrados para `espelho-dominios.test.ts` (ata (a)) | nenhum caso perdido |
| `validators/dominios-sql.test.ts` | "o TS espelha o seed da WAP": o seed das migrations = `DOMINIOS_OPERADOR`; cada domínio do TS na forma do CHECK; nenhum domínio no código | o seed da legada = a lista que o roteiro `dominios_login.sql` (D1) exige, com a lista não vazia; a forma do CHECK e "nenhum domínio no código" sobre o seed | a fonte deixa de ser o TS que saiu; a comparação passa a ser entre as duas pontas SQL que ficam |
| `identidade/sem-sigla.test.ts` | `PERMANENTES` com 3 (incluindo `dominios-email.ts`); a isenção `src/lib/ajuda/` inteira ("a ajuda cita a empresa de propósito", F56-12) | `PERMANENTES` com 2; a ajuda SEM isenção — passa pela `ajuda/sem-empresa.test.ts`, contada (o exemplo de patrimônio permitido, "WAP" como nome da empresa não) | decisão 12 (09/12-6 reverte a F56-12) |
| `scripts/db/diff-tipos.test.mts` | `funcoes.size` = 132 | 133 | a função nova |
| `scripts/db/mutacoes.test.mts` | teto 243 | 245 (exato) | as duas mutações da `0248` (decisão 14) |
| `validators/rollback-f67b`, `-f69`, `-f70`, `-f70b`, `-f70c.test.ts` | os filtros que tiravam `F70B-desfaz`/`F70C-desfaz` da ordem conferida; o 1º rollback de cada roteiro = `F70C-desfaz` | os mesmos filtros também tiram `F71-desfaz`; o 1º rollback = `F71-desfaz`, e o `F70C-desfaz` logo depois | a cadeia ganhou um elo no topo (PLAN §6); a ordem das demais é a mesma |
| `supabase/tests/catalogo_secdef.sql`, `definer_sem_tenant.sql`, `integridade_tenant.sql` | as listas fechadas de funções da F70C | as mesmas + `versoes_visiveis_desde` (91 → 92 definers; `anon` continua 2) | o censo exato |
| `supabase/tests/dominios_login.sql` | o comentário que citava o espelho TS | o comentário sem o espelho (nenhuma asserção mudou) | — |


## 4.3 A ata só cresce

`git diff origin/main -- docs/DECISOES.md`: 1 arquivo, **138 inserções, 0 remoções**. Toda a entrada F71 está no fim; nenhuma
linha de ata anterior mudou. O índice [`DECISOES-INDICE.md`](DECISOES-INDICE.md) é gerado a partir dela.

---

# 5. As decisões

- **As do Johnny**, aplicadas: 09/12-5 (Versões: cada empresa desde que entrou), 09/12-6 (a ajuda: a prosa da F70C e o "WAP"
  fora; reverte a F56-12), 09/12-7 (o `CLAUDE.md` da raiz enxuto, com ponteiros), e as herdadas (08/12-2, 08/12-3, 08/12-4;
  13/11-1 a 13/11-3; 07/12-1; 09/12-1 a 09/12-4; 16/11-4).
- **As dezesseis da fase**: [`PLAN-F71.md`](PLAN-F71.md) §5, escritas antes do primeiro commit de código (`a0caa9a0`, 14:19).
- **As da execução**: a ata [`DECISOES.md`](DECISOES.md) (2026-12-09 · F71 (v1.83.0)), itens (a) a (m). As que mudaram o caminho:
  - (b) o teto do `CLAUDE.md` da raiz: 14.298 → 14.220 bytes, o tamanho medido depois da reescrita, sem subir;
  - (e) o §3 da spec escrito pela sessão principal, com fonte por item (`F-docs/especificacao-fontes.md`);
  - (g) a stack do `CLAUDE.md` dizia o que o repositório não tem (Prettier) e omitia o que tem (`next-themes`);
  - (h) as perguntas 5 e 7 da spec viraram os itens 12 e 13 do §10 do `PLANO-MULTIEMPRESA.md`;
  - (k) a revisão adversarial (§11);
  - (l) a F3 da 1ª rodada de sabotagens saiu verde por defeito da sabotagem; a 2ª rodada a mostra vermelha;
  - (m) o SHA de código recongelado (`a965a160` → `f5cf1055`).
- **As asserções existentes que mudaram**: a lista inteira no §4.2.

---

# 6. As tabelas-verdade

A regra da decisão 1 (PLAN §5), célula a célula, com quem a prova:

| Quem pergunta | Por qual empresa | Recebe | Roteiro (CI) | Banco vivo |
|---|---|---|---|---|
| administrador, operador ou consulta ATIVO da origem | a origem | **NULL** (a lista inteira) | V1 | produção: 2 admins e 10 outros membros, todos NULL; ensaio: 1 + 2 |
| membro ativo de outra empresa B | B | o dia de criação de B (São Paulo) | V2 | ensaio: a fixture (a Alfa recebe hoje) |
| B criada às 23h30 de São Paulo (02h30 UTC do dia seguinte) | B | o dia de São Paulo, não o do UTC | V3 | ensaio: a fixture (`fuso_recebe` = ontem) |
| membro de B | A ou C | 42501 | V4 | ensaio: a Alfa pede a origem → 42501 |
| administrador da origem | B | 42501 | V5 | ensaio: a origem pede a Alfa → 42501 |
| sem vínculo, desativado, sem sessão (o tirado é uma membership inativa, o mesmo ramo do desativado) | qualquer | 42501 | V6 | ensaio: 2 sem vínculo → 42501; os dois bancos: sem sessão → 42501 |
| qualquer um, a plataforma inclusive | nula ou inexistente | 42501 | V7 | os dois bancos: empresa nula e inexistente → 42501 |
| a plataforma (sem membership) | a origem / B / C | NULL / a data de B / a de C | V8 | produção: 2 contas da plataforma, NULL (o app nem pergunta por ela) |
| — | a origem deixa de ser a mais antiga | a primeira criada é a origem | V9 | — (não há caminho que apague empresa) |
| — | empate no instante de criação | a de id menor é a origem | V10 | — |
| o catálogo | — | definer, stable, `search_path` vazio, date, só `authenticated` | V0 | o bloco (3) nos dois bancos |

E o filtro, no TypeScript ([`visiveis.test.ts`](../src/lib/versoes/visiveis.test.ts)): NULL devolve a lista inteira; a data é
inclusiva e comparada como texto `AAAA-MM-DD` (sem `new Date()`); a plataforma devolve a lista inteira sem data; a lista vazia
dá o estado vazio; a frase "A lista começa em …" só aparece quando há data. As sabotagens D1–D3 mostram o filtro vermelho
quando quebrado (§10.1).

---

# 7. O apply: o ensaio e produção

## 7.1 O gate

- **O CI verde** sobre `50d82a23` (o código congelado `f5cf1055` + docs), run 48377732017, às 15:53:02:
  - `verificar`: lint, 355 arquivos / 10.662 casos, typecheck, contraste, `next build`, `verificar:actions`;
  - `banco-sem-docker`: `db:types:diff` VERDE (41 relações, 379 colunas, 133 funções); 87 roteiros / 1.763 asserções, 0
    falhas (`versoes_por_empresa` V0–V10, `f71_rollback` rb0–rb5 e os 16 rollbacks F62–F70C com o F71 no topo); o injetor
    245/245 detectadas pelo cenário nomeado.
- **O ensaio:** o apply às 15:54:02, depois do CI verde.
- **Produção:** o apply às 15:58:00, depois do ensaio liberado (15:56:20) e **1 h 15 min** depois do commit da migration
  (`01a4ae04`, 14:43), dentro das 24 h.
- **O smoke novo contra o app de ANTES**, antes de qualquer apply (15:40:55, memória "smoke pré-deploy antes do apply"): 117 OK ·
  1 aviso · 0 falha. A única mudança da F71 no smoke é a entrada `/versoes`, que vale antes e depois.

**Como cada apply rodou:**
- pelo `apply_migration` do MCP, `name = versoes_por_empresa`, com o texto exato do arquivo (o md5 do corpo e do comentário
  conferidos contra os calculados do arquivo);
- os instrumentos: [`instrumentos.sql`](f71-evidencias/instrumentos.sql), blocos (1) a (6);
- só saem contagens, hashes, nomes de esquema e a data de criação da empresa (configuração).

## 7.2 O apply e a paridade

| Item | Ensaio | Produção | Relação |
|---|---|---|---|
| ledger | `20261209155402`, n 244 → 245 | `20261209155800`, n 237 → 238 | a última = `versoes_por_empresa` nos dois |
| o corpo | `4fdf9fc4…` / 554 | `4fdf9fc4…` / 554 | = o do arquivo |
| o comentário | `08df08ad…` / 447 | `08df08ad…` / 447 | = o do arquivo |
| o resto do catálogo da função | definer · `s` · `search_path=""` · `date` · plpgsql | idem | = o PLAN §5, decisão 1 |
| ACL | `postgres`, `authenticated` | `postgres`, `authenticated` | nada para `anon`, `public` ou `service_role` |
| funções · definer | 145 · 91 → **146 · 92** | 145 · 91 → **146 · 92** | iguais |
| `fn_md5` | `67819b61…` → `9bf73623…` | `67819b61…` → `9bf73623…` | a PARIDADE |
| as 145 de antes, sem a nova | `67819b61…` | `67819b61…` | = o "antes", byte a byte |
| policies | 62 · `4b479600…` | 62 · `4b479600…` | = o "antes", byte a byte |
| `anon` | as 2 portas | as 2 portas | = o "antes" |
| empresas · filiais · membros · profiles · contas · domínios | 1 · 6 · 5 · 5 · 5 · 3 | 1 · 6 · 15 · 17 · 14 · 3 | = o "antes" em cada banco |

## 7.3 A prova viva e a fixture

**A prova viva** (bloco 4: só leitura, `transaction_read_only`, o alvo conferido pelo `rotulo_de_ambiente()` dentro do bloco,
termina SEMPRE em `raise`). Os grupos são resolvidos como o dono ANTES do `set role` (memória "claims antes do set role"); depois,
com as claims de CADA conta, `versoes_visiveis_desde(origem)`:

| Grupo | Ensaio (15:55:03) | Produção (15:58:38) |
|---|---|---|
| administradores ativos da origem | 1 → NULL | **2 → NULL** |
| contas da plataforma | 0 (o ensaio não tem) | **2 → NULL** |
| outros membros ativos da origem | 2 → NULL | 10 → NULL |
| perfis vivos sem vínculo ativo na origem | 2 → 42501 | 0 |
| sem sessão | 42501 | 42501 |
| um administrador, empresa nula | 42501 | 42501 |
| um administrador, empresa que não existe | 42501 | 42501 |

**A fixture** (bloco 5, só no ensaio; um `do` que termina SEMPRE em `raise`, o ROLLBACK da ordem), 15:55:2x:
- a Empresa Alfa fictícia, criada agora, recebe **hoje** no fuso de São Paulo (`2026-12-09`) e 42501 quando pede a origem;
- um administrador da origem recebe NULL e 42501 quando pede a Alfa;
- a Alfa criada às 23h30 de São Paulo de ontem (02h30 UTC de hoje) recebe **ontem** (`2026-12-08`): o dia de São Paulo, não o
  do UTC.

**As contagens depois da fixture** (15:55:40): empresas 1 · filiais 6 · membros 5 · profiles 5 · contas 5 · domínios 3, as de
antes; a empresa, a conta e o domínio fictícios: 0, 0, 0.

## 7.4 As 13 checagens e os advisors

**As 13 checagens ficaram iguais ao "antes" nos dois bancos:**
- produção (15:58:45): `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 · detentor_em_estado_sem_dono 1`,
  as outras 9 = 0 (os números travados); a 14ª = 0;
- ensaio (15:55:41): `operador_sem_filial 1`, as outras 0; a 14ª = 1 (fora do alarme, como na F70C).

**Os advisors de segurança**, iguais nos dois bancos:
- `authenticated_security_definer_function_executable` **58 → 59**: a única entrada nova é `versoes_visiveis_desde(p_empresa
  uuid)`, pelo desenho (PLAN §6);
- `anon_security_definer_function_executable` 2 (as duas portas), `rls_enabled_no_policy` 8 (INFO), a proteção de senha vazada
  1: iguais.

Nenhum advisor novo por nome. O `notify pgrst` está na própria migration: o conferidor leu a função pela API logo depois, nos
dois bancos (§9).

## 7.5 Os tipos

Os tipos gerados de PRODUÇÃO pelo MCP, comparados só no bloco que a fase mudou (memória "tipos pelo MCP sem token"; o arquivo
inteiro não bate desde a v1.71.2): `versoes_visiveis_desde: { Args: { p_empresa: string }; Returns: string }`, md5
`7429b3ac…`, igual ao de `src/lib/types/database.ts`. No CI, o `db:types:diff` deu verde com 133 funções nos dois lados. Nada foi
copiado por cima.

---

# 8. O tempo por rota

A régua foi escrita ANTES de medir o "antes": [`antes/regua-de-tempo.md`](f71-evidencias/antes/regua-de-tempo.md), às 13:56:28.
O "antes" está em [`antes/tempo-antes.json`](f71-evidencias/antes/tempo-antes.json), medido das 13:56:37 às 13:58:58 com a
v1.82.0 no ar, 22 rotas (as três da fase — `/versoes`, `/ajuda/usuarios-e-senhas`, `/ajuda/acesso-e-sessoes` — entraram no
`medir.mjs` ANTES de medir). A régua:
- a mediana dos p50 logados ≤ 1,15 × a de antes (**444,1 ms** → teto 510,7 ms);
- nenhuma rota acima de max(1,30 × o p50 dela, o p50 dela + 150 ms);
- uma remedição antes de bloquear;
- a régua não sobe.

O "depois" foi medido com a v1.83.0 no ar, das 16:18:03 às 16:20:22, logo depois do smoke
([`G-producao/tempo-depois.json`](f71-evidencias/G-producao/tempo-depois.json); a comparação, rota a rota, em
[`G-producao/pos-deploy-09-12.txt`](f71-evidencias/G-producao/pos-deploy-09-12.txt)). p50 = `ttfb_mediana`.

| Medida | Antes | Depois | Teto | |
|---|---|---|---|---|
| mediana dos p50 das 18 rotas logadas | 444,1 ms | **456,0 ms** | 510,7 ms | ✅ |
| rotas acima do teto delas: max(1,30 × o antes, o antes + 150 ms) | — | **0** | 0 | ✅ |
| `/versoes` (a rota da fase) | 437,7 ms | 457,8 ms | 587,7 ms | ✅ |
| `/ajuda/usuarios-e-senhas` | 441,5 ms | 463,1 ms | 591,5 ms | ✅ |
| `/ajuda/acesso-e-sessoes` | 441,5 ms | 453,0 ms | 591,5 ms | ✅ |
| a maior subida: `/relatorios/geral` | 693,4 ms | 751,8 ms | 901,4 ms | ✅ |
| `/ajuda` | 446,8 ms | 493,3 ms | 596,8 ms | ✅ |
| `/ (dashboard)` | 474,7 ms | 483,7 ms | 624,7 ms | ✅ |
| a porta `/r/wap/relatorios/acesso` | 143,3 ms | 128,2 ms | 293,3 ms | ✅ |
| `/login` | 42,8 ms | 39,6 ms | 192,8 ms | ✅ |
| falhas | 0 | 0 | 0 | ✅ |

Ficou dentro da régua na primeira medida, sem remedição. O custo que a fase pôs é uma RPC `stable` por render de `/versoes`
(e nenhuma para a plataforma); ela não aparece acima do ruído: as rotas que a fase não toca subiram o mesmo tanto (`/ativos`
+19,2 ms, `/movimentacoes` +22,2 ms, `/pendencias` +22,1 ms; `/versoes` +20,1 ms).

---

# 9. O conferidor e o smoke

**O conferidor de formas** (a conta do smoke, só contagens):
- **Ensaio** (15:55:50–15:56:20, HEAD `05464215`, árvore limpa em `src/` e `scripts/`): 253 pontos · 88.239 linhas · **0
  recusadas**, 3 com erro, 4 reprovados ([`G-ensaio/conferidor-ensaio.json`](f71-evidencias/G-ensaio/conferidor-ensaio.json)).
  Os 4 reprovados são os MESMOS da F70C no ensaio (252 · 88.238 · 0 · 3 · 4):
  - `admin.senhas-acesso`, `admin.contas-da-empresa` e `admin.dominios-da-empresa` dão 42501: a conta do smoke no ensaio não é
    administradora, e as três leituras são só de administrador;
  - `itens.saldo-colaborador` fica sem célula, porque o ensaio não tem colaborador.
  - O ponto novo, `versoes.visiveis-desde · empresa legada`: lidas 1 · count 1 · aceitas 1 · recusadas 0.
- **Produção** (15:59:49–16:00:42, HEAD `05464215`): 277 pontos · 115.817 linhas · **0 recusadas · 0 com erro · 0 reprovados**
  ([`G-producao/conferidor-producao.json`](f71-evidencias/G-producao/conferidor-producao.json)). A F70C deu 276 · 115.757 · 0 ·
  0 · 0; o ponto a mais é o novo (`versoes.visiveis-desde`, 1 · 1 · 1 · 0). 2 descritores sem linha: `kits.ativos` e
  `kits.admin` (produção não tem kit). Varri os dois JSON: nenhum UUID, e-mail ou patrimônio.

**O smoke** sai da branch, sem flag (a única mudança da F71 no smoke é a entrada `/versoes`, que vale com o app de antes e com o
de depois):

| Rodada | Banco · app | Resultado |
|---|---|---|
| 15:40:55 | o de antes · v1.82.0 | 117 OK · 1 aviso · 0 falha |
| **15:59:03–15:59:45** | **com a `0248` · v1.82.0** | **117 OK · 1 aviso · 0 falha** |

O aviso é o de sempre: produção não tem kit, então a RLS de `kits_modelos` para `anon` não se comprova. Smoke e conferidor
rodaram em série, nunca juntos (o `signOut()` do conferidor derrubaria a sessão do smoke).

**O smoke pós-deploy** rodou da `main` em `5b70d18c`, sem a flag, com a v1.83.0 no ar, das 16:17:03 às 16:17:52. Resultado:
**117 OK · 1 aviso (o do kit) · 0 falha**. `/versoes` com HTTP 200 e 714.926 bytes (710.381 antes do deploy: a entrada
`1.83.0` a mais): o marcador de julho "Fundação: o sistema no ar, com login por convite" PRESENTE no HTML de produção — a WAP,
a origem, vê a lista inteira — e o trecho "esta empresa começou a usar o sistema" AUSENTE (a frase da lista filtrada não
renderizou).

**A Parte B do `saude.yml`**, disparada à mão às 16:20:26 (run 48384704638), comparada com a de depois da F70C (run
48342504694; a agendada de hoje, 48352524245, parou na Parte A pelo #103 e pulou a B):

| Linha | Antes (run 48342504694, depois da F70C) | Depois (run 48384704638) |
|---|---|---|
| a sessão de consulta, filiais e ativos com sessão | OK | OK, iguais |
| o resumo de integridade | 13 chaves | 13 chaves |
| a releitura | 2 → 2 achados | 2 → 2 achados |
| `backup_orfao` | FALHA 10 → 12 (linha de base do alarme → hoje) | a mesma |
| `detentor_em_estado_sem_dono` | FALHA 0 → 1 | a mesma |
| `conflito_entre_filiais` | AVISO: hoje 54, base 69 | o mesmo |
| a deriva de migrations | 0 pendentes · a mais nova `0247_suporte_do_sistema.sql` | **0 pendentes · a mais nova `0248_versoes_por_empresa.sql`** |
| o veredito | VERMELHO (2 achados) | VERMELHO (os mesmos 2 achados, do #84) |

Linha a linha (`diff` das 10 linhas `[OK]`/`[FALHA]`/`[AVISO]`/veredito), a única diferença é a deriva, que agora termina na
`0248` sem pendente. Nenhum achado novo; a 14ª não está nela (fora do alarme).

---

# 10. As sabotagens e a contagem final

## 10.1 As sabotagens

O harness é [`H-sabotagens/sabotagens.mjs`](f71-evidencias/H-sabotagens/sabotagens.mjs). Cada sabotagem segue os mesmos passos:
1. muda UM arquivo do repositório (ou cria um numa pasta temporária);
2. roda só a trava que deveria acusar;
3. grava a saída real em `H-sabotagens/<id>.txt`;
4. devolve o arquivo byte a byte (o md5 de cada arquivo tocado foi conferido antes e depois).

Rodou duas vezes:
- **a 1ª rodada** (15:38) teve a F3 verde por defeito da própria sabotagem (ata, item l). A saída ficou guardada em
  `F3-sem-a-prosa-de-tirar.rodada1.txt` e `resumo.rodada1.txt`;
- **a 2ª rodada** (~15:47) foi contra o estado final (o teto de 14.220): **21 de 21 como esperado**, o que está em
  [`resumo.txt`](f71-evidencias/H-sabotagens/resumo.txt).

| Sabotagem | O que foi quebrado | Quem acusou | Esperado → obtido |
|---|---|---|---|
| A1 | "Todo logado ATIVO lê tudo" reposta no `CLAUDE.md` da raiz | `docs-vivos.test.ts` | vermelho → vermelho |
| A2 | "nenhum código gerado ainda" reposto na spec | `docs-vivos.test.ts` | vermelho → vermelho |
| A3a | a mesma frase com um marcador de "histórico" na linha, fora da lista contada | `docs-vivos.test.ts` | vermelho → vermelho |
| A3b | a frase na raiz e uma exceção em `CITACOES` com o número errado | `docs-vivos.test.ts` | vermelho → vermelho |
| A4 | a linha do `ONBOARDING` tirada da tabela "Documentos vivos" do índice | `docs-vivos.test.ts` (o mínimo de vivos) | vermelho → vermelho |
| B1 | `src/lib/relatorios/montagem` tirado da lista de aninhados | `claude-md-mapa.test.ts` | vermelho → vermelho |
| B2 | um `CLAUDE.md` aninhado novo numa pasta temporária | `claude-md-mapa.test.ts` | vermelho → vermelho |
| B3 | o `CLAUDE.md` da raiz 200 bytes acima do teto (14.420 > 14.220) | `claude-md-mapa.test.ts` | vermelho → vermelho |
| C1 | a `1.83.0` com "WAP" | `registry.test.ts` | vermelho → vermelho |
| C2 | a `1.83.0` com "Linhares" | `registry.test.ts` | vermelho → vermelho |
| C3 | "Linhares" na `1.82.0` (o histórico fica) | `registry.test.ts` | **verde → verde** |
| C4 | a `1.83.0` com "Wap" (sem caixa) | `registry.test.ts` | vermelho → vermelho |
| D1 | o filtro pela `created_at` crua (a origem perde julho) | `visiveis.test.ts` | vermelho → vermelho |
| D2 | a plataforma filtrada pela data | `visiveis.test.ts` | vermelho → vermelho |
| D3 | a empresa nova vendo uma entrada anterior à data dela | `visiveis.test.ts` | vermelho → vermelho |
| E | a função sem a guarda (M1) e a origem recebendo a data (M2) | `versoes_por_empresa.sql`, pelo injetor (V4–V7 e V1, V8–V10 vermelhos) | vermelho → vermelho, na mesa ([`E-injetor/`](f71-evidencias/E-injetor/mutacoes-f71-mesa.txt)) e no CI (run 48377732017) |
| F1 | a lista de domínios da WAP de volta numa página da ajuda | `sem-empresa.test.ts` (a empresa nomeada e o domínio real) | vermelho → vermelho |
| F2 | "posse da WAP" de volta | `sem-empresa.test.ts` | vermelho → vermelho |
| F3 | a prosa de "Tirar da empresa" removida (as duas ocorrências de "sai da lista de usuários") | `gestao.test.ts` | vermelho → vermelho (2ª rodada) |
| G | `'@wap.ind.br'` como literal em `src/lib/format.ts` | `sem-sigla.test.ts` e `espelho-dominios.test.ts` | vermelho → vermelho |
| H | uma entrada fictícia no fim de `DECISOES.md` sem regerar o índice | `indice-decisoes.test.ts` | vermelho → vermelho |
| I | o `F71-desfaz.sql` devolve o catálogo à impressão de antes da `0248`; os rollbacks F62–F70C com o F71 no topo | `f71_rollback.sql` e `f62`…`f70c_rollback.sql` | verde no CI (run 48377732017); na mesa, [`E-rollback/`](f71-evidencias/E-rollback/mesa-rollbacks-e-catalogos.txt) |
| J | o `marcadorAusente` de `/versoes` de volta a "começou a usar o sistema" (o achado ALTA da revisão) | `smoke-versoes.test.ts` | vermelho → vermelho |


**Os limites declarados:**
- **na I**, 2 dos 20 roteiros de rollback e catálogo (`f67_rollback`, `f67b_rollback`) ficam vermelhos NA MESA (rb2/rb4: o hash
  de policies do PG 17.5/WASM contra a constante do CI). Eles falham iguais na base `0247`, sem a F71 (ata (f)); no CI os 17
  roteiros de rollback ficaram verdes (`f71_rollback` 6 asserções, `f70c_rollback` 9, … `f62_rollback` 4);
- **as sabotagens de TypeScript e de documento** não estão no injetor, que só muta SQL. A prova delas é a saída real em
  `H-sabotagens/`.

## 10.2 A contagem final, antes × depois

| | Antes (v1.82.0) | Depois (v1.83.0) |
|---|---|---|
| testes (Vitest, CI) | 348 arquivos · 10.544 casos | **355 arquivos · 10.662 casos** (run 48377732017) |
| roteiros SQL do CI | 85 · 1.746 asserções | **87 · 1.763 asserções** · 0 falhas |
| mutações (teto) | 243/243 | **245/245** |
| funções em `public` · `security definer` | 145 · 91 | **146 · 92** (nos dois bancos) |
| `db:types:diff` (funções) | 132 | **133** |
| executáveis por `anon` | as 2 portas | iguais |
| policies | 62 · `4b479600…` | iguais (nenhum texto de policy mudou) |
| linhas em `empresas`, `filiais`, `membros`, `profiles` | ensaio 1 · 6 · 5 · 5; produção 1 · 6 · 15 · 17 | iguais |
| advisors: `anon_security_definer` · `authenticated_security_definer` · `rls_enabled_no_policy` · senha vazada | 2 · 58 · 8 · 1 | 2 · **59** · 8 · 1 |
| as 13 checagens | produção `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 · detentor_em_estado_sem_dono 1`; ensaio `operador_sem_filial 1` | iguais |
| a 14ª (fora do alarme) | ensaio 1; produção 0 | iguais |
| conferidor | F70C: ensaio 252/88.238/0 recusadas; produção 276/115.757/0 recusadas, 0 reprovados | ensaio 253/88.239/0 recusadas; produção **277/115.817/0 recusadas, 0 reprovados** |
| smoke | 117 OK · 1 aviso · 0 falha (v1.82.0) | 117 OK · 1 aviso · 0 falha (a `0248` com o app de antes, e de novo com a v1.83.0 no ar) |
| tempo por rota | mediana dos p50 logados 444,1 ms | 456,0 ms, 0 rotas acima do teto (§8) |
| entradas do registry | 124 | 125 (`1.83.0`) |
| `CLAUDE.md` da raiz | 14.298 bytes | **14.220** bytes |
| aninhados `CLAUDE.md` na lista da raiz | 14 (15 no disco) | 15 = 15 no disco |
| `PERMANENTES` em `sem-sigla.test.ts` | 3 | **2** (o espelho saiu) |
| travas de documento | — | `docs-vivos` (13 frases revogadas, 17 citações contadas), `claude-md-mapa` (teto 14.220), `indice-decisoes` |
| Parte B | 13 chaves · 2 achados (#84) · deriva até a `0247` | 13 chaves · os mesmos 2 achados · deriva até a `0248`, 0 pendentes |

---

# 11. A revisão adversarial

Um revisor em contexto limpo (opus), pelo SHA `ff31aa1a`, antes de congelar o código. Ele leu a `0248`, o roteiro, o filtro, a
página, a query, a porta, as travas de documento, a ajuda e o smoke. O veredito, com o destino de cada achado, está na ata
(item k):

- **Nenhum furo de segurança na `0248`.** A guarda vem antes da leitura, o `search_path` é vazio, o EXECUTE é só de
  `authenticated`, e a empresa alheia e a inexistente dão o mesmo `42501`.
- **Nenhuma regressão para a WAP.** A origem recebe `NULL`, e com ele a lista inteira, julho incluído.

| Gravidade | Achado | Destino |
|---|---|---|
| ALTA | o `marcadorAusente` do smoke de `/versoes` ("começou a usar o sistema") está na própria entrada `1.83.0`, que a WAP vê: o smoke reprovaria logo depois do deploy | corrigido (`970293b9`): o trecho virou "esta empresa começou a usar o sistema", que está nas duas frases da lista filtrada e em nenhuma entrada; a trava de mesa nova é `smoke-versoes.test.ts`, e a sabotagem J a mostra vermelha com o marcador antigo; o smoke novo passou contra o app de ANTES (15:40:55, 0 falha) |
| MÉDIA | a lista de vivos da trava de documentos: tirar uma linha da tabela do índice tirava o documento da varredura em silêncio | corrigido (`a965a160`): o conjunto mínimo de vivos e de ADRs ficou fixo, e a ata fica fora com asserção (sabotagem A4) |
| BAIXA | três frases da ajuda: "com a lista inteira", "as cinco filiais" duas vezes | reescritas (`f1a969bb`) |
| BAIXA | a sigla sem caixa ("Wap") escapava da trava neutra do registry | corrigido: a palavra é procurada sem caixa sobre o texto sem acento, com dois casos novos ("Wap" acusa, "swap" não); sabotagem C4 |
| BAIXA | `rollback-f71.test.ts` travava a migration da fase seguinte | corrigido: a primeira migration a partir da `0248` é a `0248` (o molde da F70C) |
| BAIXA | "guarda antes de qualquer leitura" não é travada pela POSIÇÃO | backlog (§15): travar a ordem do corpo é regex sobre corpo, com os furos conhecidos; a função só devolve uma data |

Depois das correções:
- a suíte inteira, o lint, o typecheck e o build rodaram de novo na mesa (355 arquivos, 10.662 casos);
- as 21 sabotagens rodaram duas vezes, a 2ª contra o estado final (§10.1);
- o código foi congelado em `a965a160` e recongelado em `f5cf1055` por causa do teto do `CLAUDE.md` (ata, item m).

---

# 12. Os 19 critérios, autoverificados

| # | Critério | Estado | Onde está a prova |
|---|---|---|---|
| 1 | lint, test, typecheck, build limpos; contraste e `verificar:actions` verdes; `banco-sem-docker` verde com roteiros, injetor e `db:types:diff` | ✅ | a mesa sobre `f5cf1055` (355 arquivos, 10.662 casos; lint 0; typecheck 0; build ✓) e o CI, run 48377732017 (§7.1) |
| 2 | o `PLAN-F71.md` antes do primeiro commit de código, com os 18 fatos, a tabela das frases velhas sem célula sem destino, os censos, as 16 decisões, a migration e o rollback | ✅ | `a0caa9a0` (14:19) antes de `2a3c9bbc`/`f21d08eb`; PLAN §1–§6 |
| 3 | o "antes" nos dois bancos, antes do apply; a régua escrita antes do tempo; as fotos "antes"; só números, datas, nomes e hashes | ✅ | `antes/antes-09-12.txt` (13:59), `regua-de-tempo.md` (13:56:28) antes de `tempo-antes.json` (13:56:37), `antes/fotos/`; refeito logo antes de cada apply (§7.2) |
| 4 | a `0248` é a única migration, ADITIVA, cabeçalho validado, rollback no rodapé, `db:lock` no mesmo commit; nenhuma policy mudou de texto e nenhuma linha mudou | ✅ | `01a4ae04`; o classificador no CI; `pol_md5` igual antes × depois nos dois bancos e as contagens iguais (§7.2) |
| 5 | as versões: a WAP vê as mesmas + a `1.83.0` (smoke de produção); a plataforma vê tudo; a empresa nova só a partir da data (mesa, CI, fixture); o estado vazio; 42501 para quem não é membro; nenhuma entrada acima da `1.82.0` nomeia cliente | ✅ | o smoke depois do deploy (§9), `visiveis.test.ts`, `versoes_por_empresa.sql`, a fixture (§7.3), `registry.test.ts`, sabotagens C e D |
| 6 | a ajuda: a prosa de "Tirar da empresa" e da aba "Domínios"; nenhuma lista de domínios da WAP; nenhum "WAP" como nome da empresa; os exemplos de patrimônio ficam; asserção trocada por uma mais forte e declarada; `PERMANENTES` com 2 e sem isenção da ajuda | ✅ | `sem-empresa.test.ts`, `gestao.test.ts`, `sem-sigla.test.ts`; §4.2 (as asserções trocadas); sabotagens F e G |
| 7 | o `CLAUDE.md` da raiz: ≤ 14.298 bytes; cada frase velha com destino cumprido; mapa e aninhados pela trava; numeração e sentido das regras; o modelo do `ADR-002` com ponteiro | ✅ | 14.220 bytes; PLAN §3.2 (frase a frase); `claude-md-mapa.test.ts`; sabotagens A1, B1–B3 |
| 8 | a spec descreve o sistema de hoje, sem o cabeçalho F59 e sem "nenhum código gerado ainda", com a camada de empresa, o que não existe dito como tal e cada afirmação com fonte; PLANEJAMENTO e ARQUITETURA alinhadas | ✅ | `a5aa977a`, `cf2da956`, `38d17ecf`; `F-docs/*-fontes.md`; sabotagem A2 |
| 9 | `docs-vivos.test.ts`: os vivos do `docs/README.md`, as frases revogadas com o porquê, as citações históricas contadas; a sabotagem A com saída real | ✅ | `scripts/docs/docs-vivos.test.ts`; sabotagens A1–A4 |
| 10 | o índice de `DECISOES.md` gerado e travado; nenhuma linha da ata original mudou | ✅ | `docs/DECISOES-INDICE.md`, `indice-decisoes.test.ts`; `git diff origin/main -- docs/DECISOES.md` só acrescenta no fim (§4.3); sabotagem H |
| 11 | o `docs/README.md` reclassificado, "Histórico" como índice, nenhuma informação perdida | ✅ | `df492aee`; `F-docs/readme-links.txt` (o conferidor de links, pasta a pasta) |
| 12 | a ficha F71, o §10 (itens 2 e 4), as notas F72/F73, a emenda F71 da MATRIZ, o Anexo F71 do RUNBOOK e os aninhados | ✅ | `a033d831`, `5a942f13`, `ea9b8bb0`; o ✅ da ficha e as cinco células da MATRIZ no PR de documentação |
| 13 | o rollback em `supabase/rollback/F71-desfaz.sql`, ensaiado no CI, e os rollbacks F62–F70C medidos com a F71 no lugar | ✅ | `f71_rollback.sql` e `f62`…`f70c_rollback.sql` no CI (run 48377732017); `E-rollback/mesa-rollbacks-e-catalogos.txt` |
| 14 | a decisão do injetor na ata; as mutações entraram, detectadas pelo cenário nomeado; o teto exato | ✅ | decisão 14; `E-injetor/mutacoes-f71-mesa.txt`; o injetor do CI 245/245 (run 48377732017) |
| 15 | para a WAP, as telas fora da fase iguais: o tempo por rota na régua, as 13 checagens nos números travados, o conferidor com 0 recusadas | ✅ | §7.4, §8, §9 |
| 16 | `1.83.0` no `package.json`, `CHANGELOG.md` e `registry.ts`; a tag anotada `v1.83.0` publicada no merge do PR de documentação | ✅ | `843819d5`; a tag no PR de documentação |
| 17 | as sabotagens A a I com saída real | ✅ | `H-sabotagens/` (A–D, F–H e J: 21 sabotagens), `E-injetor/` (E), `E-rollback/` e o CI (I) — §10.1 |
| 18 | nenhum dado real em migration, teste, roteiro, prévia, foto, evidência ou log; ninguém abriu o `.env.local` | ✅ | as fixtures fictícias (`Empresa Alfa`, `@alfa.example`, `@exemplo.test`); as provas vivas devolvem só contagens e histogramas; o `.env.local` só entrou por `--env-file` |
| 19 | o relatório no padrão da F45 à F70C: o roteiro do Johnny no topo, a tabela de tempo, o estado de repouso e o "não prova" | ✅ | este arquivo, §1, §2, §13, §14 |

---

# 13. O estado de repouso

Se o projeto parar aqui por dois meses:
- **a WAP é a única empresa.** A tela Versões é a de antes, com a `1.83.0` no topo: a WAP é a origem e recebe "todas" do banco,
  e a plataforma nem pergunta. A ajuda fala "da sua empresa", aponta para a aba "Domínios" e explica "Tirar da empresa";
- **a regra para a segunda empresa está pronta:** ela verá as versões a partir do dia em que for criada, com a frase "A lista
  começa em …" e o estado vazio quando ainda não houver versão nova. Nada disso foi exercido com dado real em produção (de
  propósito: só na mesa, no CI e na fixture desfeita do ensaio);
- **os documentos vivos estão travados:** `docs-vivos.test.ts` (as 13 frases revogadas e as 17 citações contadas),
  `claude-md-mapa.test.ts` (o mapa, os aninhados e o teto de 14.220 bytes) e `indice-decisoes.test.ts` (o índice da ata).
  Quem acrescentar uma entrada à ata roda `node scripts/docs/indice-decisoes.mjs`; quem mudar o `CLAUDE.md` da raiz cabe no
  teto ou registra a decisão;
- **as entradas novas do registry** não nomeiam cliente (trava em `registry.test.ts`, da `1.83.0` em diante);
- **nada agendado por esta fase.** Não há contração. A Parte B segue vermelha pelos 2 achados de dados do #84, e a Parte A
  pelo #103, como antes;
- **os tipos** batem com os gerados de produção no bloco que a fase mudou (§7.5).

---

# 14. O que este relatório NÃO prova

- **Que uma segunda empresa real vê só as suas versões.** Foi provado com fixtures: no CI (`versoes_por_empresa.sql`), na mesa
  (`visiveis.test.ts`, as fotos) e numa transação desfeita no ensaio. Nenhuma segunda empresa existe em produção.
- **Que o operador e o consulta da WAP recebem "todas".** A prova viva de produção usou as claims de cada administrador ativo
  da WAP, de cada conta da plataforma e dos outros membros ativos (§7.3); o ramo é o mesmo (`papel_na_empresa` não nulo), e o
  roteiro do CI cobre o administrador e o consulta da origem (V1) e o operador de outra empresa (V2).
- **Que a guarda vem ANTES de qualquer leitura por construção.** O corpo diz isso e a mutação M1 (sem a guarda) é pega pelo
  roteiro; a POSIÇÃO da guarda não é travada (ata (k), backlog §15).
- **Que todo documento vivo está certo frase a frase.** A trava pega as 13 frases revogadas e a contagem das citações; a
  verdade do resto vem do censo (`A-censo/`) e da fonte de cada afirmação (`F-docs/`), não de um teste.
- **Que as ~30 páginas da ajuda não fotografadas ficaram iguais além do censo.** A varredura de texto (`sem-empresa.test.ts`)
  e os testes de cada página cobrem o texto; o pixel só das quatro fotografadas.
- **O pixel da produção real.** Não há captura de tela de produção; a prova é a prévia estática e os marcadores no HTML.
- **Nada sobre os dados do #84.** As 13 checagens só foram lidas.

---

# 15. Pendências e backlog nomeado

- **F72**: o piso (o texto das policies por empresa). **F73**: o piloto — a primeira empresa nova com domínios, administrador
  próprio, sigla, cor e régua; as telas sem sessão (08/12-4); o cadastro público; o seed com duas empresas (16/11-4).
- **O diagnóstico do #84** (entrega avulsa).
- **Da revisão adversarial desta fase** (ata F71, item k): a ordem "guarda antes de qualquer leitura" no corpo da `0248` não é
  travada pela posição (a asserção 4 de `definer_sem_tenant.sql` exige a primitiva, não onde ela está).
- **Dos documentos, fora do censo desta fase** (achados no caminho, não corrigidos: o escopo é o censo):
  - `docs/RUNBOOK-ALARME.md` ainda diz "doze checagens" (linhas 10 e 19; são 13 desde a F64, e a 14ª da F70C fica fora do
    alarme): o `docs/README.md` registra a diferença na linha do documento, e o conserto é uma entrega avulsa de documentação;
  - o cabeçalho de status dos dois documentos de exploração do SharePoint;
  - as linhas datadas do `RUNBOOK-BANCO.md` sobre `VIEW_SESSION_SECRET` e `contexto_da_sessao`;
  - as linhas A5/A6/A7 da `MATRIZ-REGRAS.md` sobre o visualizador;
  - a frase da ajuda "Visualizador — entra por uma senha de acesso e só enxerga os relatórios (/relatorios)"
    (`acesso-e-sessoes.ts:45`): a porta pública é `/r/<slug>` desde a F68.
- **Backlog** (das fases anteriores, sem mudança): o write-skew da trava do último administrador (F70C); a diferença P0002 ×
  42501 nas RPCs de gestão; a corrida do banimento de emergência; derrubar `profiles.papel`/`ativo`; apagar admin inativo; o
  DML do `service_role` em `plataforma_admins`; o código morto do `'dev'` nas RPCs de conta; `listUsers` em `scripts/seed.ts`
  e `scripts/import/guard.ts`; os caminhos sem `.max()` e os pares de tetos da F66B; `movimentacoes.itens_faltantes`; o
  `savepoint` por linha na RPC do import; a paginação keyset; o WARN `multiple_permissive_policies` de `pendencias_item`; a
  retenção dos backups antigos; a fila da montagem pela porta; as `rel_*` como as rotas mais lentas; a dívida de contraste
  dos usos de conteúdo do amarelo da casa.
