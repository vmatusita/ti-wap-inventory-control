# RELATÓRIO F70B — A cara da empresa (v1.81.0)

*08/12/2026 · ordem: [`docs/prompts/F70B-cara-da-empresa-ultracode.md`](prompts/F70B-cara-da-empresa-ultracode.md) · plano:
[`PLAN-F70B.md`](PLAN-F70B.md) · ata: [`DECISOES.md`](DECISOES.md) (2026-12-08 · F70B (v1.81.0)) · branch
`f70b-cara-da-empresa` · PR de código [#115](https://github.com/vmatusita/ti-wap-inventory-control/pull/115) · migrations
`0237`–`0240` (todas ADITIVAS) e a contração `0241` (PR [#116](https://github.com/vmatusita/ti-wap-inventory-control/pull/116)) · evidências: [`f70b-evidencias/`](f70b-evidencias/).*

> **Estado: ENTREGUE em 08/12, v1.81.0 no ar** (`/api/saude`: `1.81.0` · `2b08c90` · ok). As quatro aditivas (`0237`–`0240`)
> e a contração (`0241`) estão aplicadas e provadas nos dois bancos.
> - **O código:** congelado em `d372078a`, com o CI verde. O merge do #115 foi às 14:22:57 e o deploy terminou às 14:23:55.
> - **As aditivas:** o conta a conta deu divergência 0 nas 14 contas vivas. A porta, as views (iguais ao "antes"), as 13
>   checagens e o advisor ficaram nos números esperados. O smoke deu 0 falha, depois do conserto de um marcador (ata (w)), e
>   o conferidor 0 recusadas.
> - **A contração:** no ensaio às 15:00:47, com Δ 0 na janela. Em produção às 15:14:09, **antecipada por decisão do Johnny
>   com o portão vermelho**: Δ +1, uma aba presa à v1.80.1 (ata (dd), §7.6). Depois do drop, 0 chamada à antiga, o smoke com
>   0 falha e o conferidor com 0 recusadas. Merge do #116 às 15:18:50.
> - **A Parte B** do `saude.yml` (run 48128720151): a deriva limpa, com a `0241` como a mais nova no ledger. O vermelho é
>   pelos mesmos 2 achados de dados do #84 de antes da fase; nenhum achado novo ([`G-producao/parte-b.txt`](f70b-evidencias/G-producao/parte-b.txt)).
>
> **Uma ressalva**, no critério 6: o drop em produção não teve a prova de que nada chamava a antiga. Teve, em vez dela, a
> decisão do dono do sistema, tomada com o custo à vista.

A tela deixou de supor a WAP. O chip do topo, o título da aba, a descrição, a cor da moldura, a régua do patrimônio e o termo
passam a ser os da **empresa da sessão** (`contexto_com_marca`, a função nova do contexto, `0238`), e na porta pública os da
**empresa do endereço** (o pedido `marca`, `0239`). O nome do sistema ("Estoque TI") e o crédito são do produto. As telas sem
sessão (login, convite, confirmar) ficam com a marca da WAP até a F73. A cor veste só a moldura, e o contraste vem da
derivação (`src/lib/identidade/cor.ts`), nunca da cor crua do banco. A régua do patrimônio é a da empresa da linha, só no
TypeScript. O termo segue a lista do banco (`empresas_com_modelo_de_termo()`), e quem não tem modelo lê a frase do gatilho da
`0192` no lugar do botão. A fase fecha também o que a F70 deixou: a trava 8 do leitor direto passa a valer por consulta, e as
views de colaboradores agrupam por empresa (`0240`). **Para a WAP, nada muda na tela** — provado pela prévia pixel a pixel,
pelos marcadores do smoke no HTML de produção e pelo conta a conta.

---

# 1. O ROTEIRO DO JOHNNY — o que ficou com você

## 1.1 A sua conferência

1. **Entre com a conta do dia a dia e use o sistema como sempre.** O chip `WAP`, o amarelo do topo, o título da aba
   ("… · Estoque TI WAP"), os 7 dígitos do patrimônio e o botão "Gerar termo" são os de ontem.
2. **Abra as fotos fictícias** das quatro empresas (WAP, Alfa, Beta e Gama), claro e escuro, 1366 e 390:
   [`f70b-evidencias/depois/previa/`](f70b-evidencias/depois/previa/). A Alfa tem cor escura e termo; a Beta, cor clara,
   régua 6 e sem termo (o aviso no lugar do botão); a Gama, cor média. A comparação da WAP com as fotos de antes está em
   [`depois/comparacao-wap.txt`](f70b-evidencias/depois/comparacao-wap.txt) e o contraste medido da moldura em
   [`depois/contraste-moldura.json`](f70b-evidencias/depois/contraste-moldura.json).
3. **Abra `/api/saude`**: `1.81.0` e o commit do merge. No dia seguinte, confira a execução agendada da Parte B do
   `saude.yml`: a deriva sem pendente, com a mais nova no ledger sendo a `0241` (depois da contração), e as 13 checagens nos
   números travados (`backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 · detentor_em_estado_sem_dono 1`, as
   outras 0). A Parte B segue vermelha pelos 2 achados de dados do #84, como antes da fase.
4. **`git diff v1.80.1 v1.81.0 --stat`**.
   - **Devem aparecer:** `supabase/migrations/0237_*` a `0240_*` (e a `0241_*` pelo PR de contração) com o
     `migrations.lock.json`; `supabase/rollback/F70B-desfaz.sql`; os roteiros novos `contexto_com_marca.sql`,
     `porta_marca.sql`, `colaboradores_por_empresa.sql` e os catálogos/rollbacks com as linhas F70B; `src/lib/identidade/**`,
     `src/lib/patrimonio.ts`, `src/lib/termos/disponibilidade.ts`, `src/lib/empresa/**`, `src/components/layout/**`, as
     páginas de `src/app/(app)/**` e `src/app/r/**`; `src/lib/types/database.ts`; `scripts/db/mutacoes.mjs`,
     `scripts/smoke/smoke-prod.mjs` (os marcadores da WAP), `scripts/design/previa-f70b.tsx`; `package.json`, `registry.ts`,
     `CHANGELOG.md`; os `CLAUDE.md` aninhados; `docs/**`.
   - **Não devem aparecer:** migration antiga alterada, texto de policy, `0192`, `src/lib/ajuda/conteudo/**`, "filial" →
     "unidade", as telas de usuários e domínios da F70C, o `CLAUDE.md` da raiz, `.github/workflows/**`,
     `scripts/smoke/linha-de-base.json` com número maior, `package-lock.json`.
5. **Abra [`f70b-evidencias/`](f70b-evidencias/)**: `antes/` (o "antes" dos dois bancos e o tempo), `B-travas/` (os
   vermelhos), `E-injetor/` (as 5 mutações na mesa), `depois/` (as fotos e o contraste), `F-ensaio/` e `G-producao/` (os
   applies, a prova viva, o smoke e o conferidor) e `H-sabotagens/` (as sabotagens A a L).

## 1.2 O rollback, se precisar

**O app PRIMEIRO** (RUNBOOK-BANCO, Anexo F70B; ensaiado em `supabase/tests/f70b_rollback.sql` e nos roteiros de rollback
anteriores, com o `F70B-desfaz.sql` abrindo cada cadeia):

1. **Se a contração `0241` já estiver aplicada:** primeiro o bloco que recria `contexto_da_sessao` (o rollback da `0241`, no
   rodapé dela e no `F70B-desfaz.sql`), pelo SQL do painel. O app velho (`1.80.1`) chama a função antiga em todo request.
2. **O revert do PR de código e o deploy:** `git revert -m 1 <merge>`, um PR com o revert e o merge. A Vercel publica a
   `1.80.1`. Confira `/api/saude`.
3. **Só depois, o banco:** o conteúdo EXATO de [`supabase/rollback/F70B-desfaz.sql`](../supabase/rollback/F70B-desfaz.sql)
   pelo SQL do painel, primeiro no ensaio e depois em produção. Ele derruba `contexto_com_marca`, devolve
   `relatorio_publico_dados` ao corpo da `0216`, devolve `v_colaboradores_textos` ao corpo da `0144` (saem a função de
   partição e a view nova por filial), tira a coluna `sigla` e, no topo, recria `contexto_da_sessao` se a contração já tiver
   rodado. É idempotente, não toca dado de negócio e não mexe no ledger.
   - Rodá-lo com o app novo no ar quebraria a sessão: o app chama `contexto_com_marca` em todo request.
   - Se for preciso descer mais (F70), o `F70B-desfaz.sql` vem ANTES do `F70-desfaz.sql`, nunca depois.

## 1.3 As pendências que continuam suas (das fases anteriores)

- o cadastro público ligado nos dois projetos (antes da F73);
- as senhas dos gestores no formato antigo;
- `VIEW_SESSION_SECRET` na Vercel (o repositório não a usa desde a F68B);
- as issues #103 e #84 (a Parte B segue vermelha pelos dados do #84, não pela fase).

## 1.4 Lembretes

- O próximo prompt é o da **F70C** (a governança de contas por empresa: domínios, convite, "Tirar da empresa").
- **Mudar a sigla, a cor ou a régua de uma empresa é migration** até a F73 (RUNBOOK, Anexo F70B, receita (b)). A da WAP não
  muda.
- **Liberar o termo para outra empresa é migration** com os modelos dela (a lista da `0192`), fora desta fase.

---

# 2. A tabela de tempo

Horário de Brasília.

| Frente / passo | Início | Fim |
|---|---|---|
| A ordem colada, a branch e o estado da `main` (`v1.80.1`, árvore limpa) | 10:50 | 10:54 |
| Frente A: o censo, os instrumentos e o "antes" nos dois bancos (10:57–11:00), o tempo "antes" (10:58–11:02) e o PLAN (`b1fc1b1d`) | 10:54 | 11:18 |
| A prévia estática e as fotos "antes" da WAP (`6ff703ba`, `e49a331e`) | 11:18 | 11:25 |
| Frentes B a E em paralelo (as travas vermelhas, as 4 migrations, os roteiros e o rollback, o app, o injetor) e a integração na mesa (PGlite, a suíte, o typecheck, o lint) | 11:25 | 12:47 |
| Os commits da fase (`c74d493b` … `edba9d11`) e o push | 12:47 | 12:52 |
| Os marcadores do smoke, as prévias das três empresas fictícias e a comparação de pixels | 12:52 | 12:59 |
| A versão `1.81.0`, a ata, a documentação (sonnet) e os instrumentos do "depois" provados na mesa | 12:59 | 13:10 |
| A revisão adversarial (3 lentes opus + cético), as correções (`d372078a`) e o SHA congelado | 13:08 | 13:40 |
| O CI sobre o `5d344834` (= o código congelado + docs): `verificar` e `banco-sem-docker` verdes (run 48108012754) | 13:36 | 13:44 |
| O ensaio: o "antes" refeito (13:36), os 4 applies (ledger 13:45–13:51), a prova viva, a fixture desfeita e o conferidor | 13:36 | 13:54 |
| Produção: o "antes" refeito (13:53), os 4 applies (ledger 13:54–13:58), a prova viva, as checagens, os advisors e a paridade | 13:53 | 14:00 |
| Produção: o smoke da branch (1 falha do instrumento), o conferidor, os tipos gerados; o conserto do marcador e o smoke de novo (0 falha) | 14:00 | 14:08 |
| O CI do `f03aa9ee` (as evidências do apply), o PR #115 CLEAN e o merge normal (`92aa63a7`, 14:22:57) | 14:08 | 14:23 |
| O deploy da Vercel (pronto às 14:23:55), `/api/saude` `1.81.0`, o T0 da janela nos dois bancos (14:24:13 e 14:29:07), o smoke pós-deploy (0 falha) e o tempo por rota (14:26–14:28) | 14:23 | 14:30 |
| A ata do pós-deploy, as sabotagens no relatório, a contagem "uma por request" (14:36–14:38) e o CI do #116 verde | 14:30 | 14:42 |
| A contração no ENSAIO: o catálogo de antes (14:41), o T1 da janela (15:00:34, Δ 0), o apply (ledger 15:00:47), o catálogo, os advisors, as checagens e o conferidor | 14:41 | 15:03 |
| A espera do teto da Skew Protection para produção (planejada até depois das 02:24 de 09/12), interrompida pela pergunta do Johnny | 15:03 | 15:05 |
| A pergunta e a explicação; a releitura das 15:11:24 (Δ +1, portão vermelho, apply parado); a decisão do Johnny de aplicar | 15:05 | 15:13 |
| A contração em PRODUÇÃO: o catálogo de antes (15:13:58), o apply (ledger 15:14:09), o catálogo, as checagens e os advisors; o smoke (15:14–15:15) e o conferidor (15:15–15:17), em série; os logs da API | 15:13 | 15:18 |
| O merge do #116 (15:18:50, `2b08c909`), a Parte B disparada, o worktree removido, o deploy da `main` (`2b08c90`) | 15:18 | 15:21 |
| A Parte B (vermelha só pelo #84, a deriva limpa), os logs da API depois do drop, a ficha, o CHANGELOG, os índices e o relatório | 15:21 | 15:30 |
| O PR de documentação (este relatório no estado final), o CI, o merge normal e a tag anotada `v1.81.0` no commit do merge | 15:30 | o horário do merge está no PR |

---

# 3. O que mudou, por arquivo e por quê

O desenho inteiro está no [`PLAN-F70B.md`](PLAN-F70B.md), com as tabelas-verdade e as vinte e duas decisões.

| Área | O que mudou | Por quê |
|---|---|---|
| `supabase/migrations/0237`–`0240` + `migrations.lock.json` | `0237`: `empresas.sigla` (CHECK de forma, a WAP com `WAP` pelo default literal que sai no mesmo arquivo). `0238`: `contexto_com_marca(p_empresa)` — as linhas e a escolha da `0231` byte a byte, mais `sigla`, `cor_acento`, `patrimonio_digitos` e `emite_termo` de cada linha. `0239`: o pedido `marca` em `relatorio_publico_dados` (o resto é a `0216` byte a byte). `0240`: `textos_de_colaboradores_por_empresa()` (INVOKER), `v_colaboradores_textos` lendo dela, e a view nova `v_colaboradores_consolidacao_por_filial` | a marca é dado da empresa; a função nova ao lado da antiga (expandir/contrair); a porta sem função `anon` nova; o mesmo nome em duas empresas não vira um grupo |
| `supabase/rollback/F70B-desfaz.sql`, `supabase/tests/**` | o rollback e o `f70b_rollback.sql`; `contexto_com_marca.sql` (C0–C11), `porta_marca.sql`, `colaboradores_por_empresa.sql`; o forjado em `isolamento_tenant.sql`; os catálogos e as cadeias de rollback com o `F70B-desfaz` primeiro | a prova SQL de cada decisão |
| `src/lib/identidade/**` | `cor.ts` (a derivação: o acento sobre o cromo e o texto sobre o acento, por luminância WCAG 2.1), `sistema.ts` (produto × empresa), as travas (o cubo sRGB nos dois temas, a moldura, a identidade, sem literal, sem sigla, sem sessão) | contraste por construção; a sigla nunca escrita como texto |
| `src/components/layout/**`, `src/app/globals.css` | `marca-da-empresa.tsx` (o `<style>` no `:root`), `marca.tsx` (a sigla por prop), os tokens `--marca-acento`/`--marca-acento-texto` nos usos da moldura | a cor só na moldura; os portais herdam do `:root` |
| `src/app/(app)/layout.tsx`, `src/app/r/[empresa]/**` | `generateMetadata` por empresa; a marca do endereço na porta | o título e a descrição da empresa |
| `src/lib/patrimonio.ts`, `src/lib/validators/**`, `src/lib/import/**`, as actions de compra, devolução, ativo e movimentação, os formulários | `formatoPatrimonio(digitos, sigla)`, a regex montada por chamada, a régua tirada da empresa da guarda ou da filial | a régua da empresa, nunca da entrada |
| `src/lib/termos/disponibilidade.ts`, a ficha, o painel de sucesso, a fila de pendências | `MSG_TERMO_INDISPONIVEL` e o gate `emiteTermo` do contexto | o termo pela lista do banco |
| `src/components/relatorios/**` | o marcador `{sigla}` nas frases da reserva técnica; o filtro da tabela com a régua da linha | as frases da empresa |
| `src/lib/empresa/leitor-direto.test.ts` e as leituras que ele achou | a trava 8 pela árvore de sintaxe; o lote de movimentação lendo as filiais dos alvos; a consolidação de colaboradores pela view por filial | o que a F70 deixou |
| `src/lib/types/database.ts` | a coluna, a função e as formas da `0240`, à mão ("F70B hand-fix") até a geração depois do apply | o app compila antes do apply |
| `scripts/db/mutacoes.mjs` (+ teste) | 5 mutações (teto 234) | o injetor com as mutações da fase |
| `scripts/smoke/smoke-prod.mjs` | os marcadores da WAP em toda rota logada e na porta; `--app-antes-da-f70b` | a prova de "nada muda" no HTML de produção |
| `scripts/design/previa-f70b.tsx`, `medir-contraste-moldura-f70b.mjs` | a prévia com quatro empresas e a medida do contraste | as fotos e o contraste |
| `docs/**`, os `CLAUDE.md` aninhados | a ficha F70B, a emenda da matriz de regras (R-ACC-199 a 206), o ADR-002 §25, a `ARQUITETURA.md`, o Anexo F70B do `RUNBOOK-BANCO.md`, a ata | os documentos da Frente F |
| `package.json`, `registry.ts`, `CHANGELOG.md` | `1.81.0` | regra 8 |

---

# 4. Os números MEDIDOS × a ficha

A tabela dos 19 fatos remedidos está no PLAN §1 (10:40–11:15). As divergências com a ordem, cada uma explicada lá:

1. **Os consumidores da identidade** (fato 5): `casco-de-autenticacao.tsx` e `acesso-form.tsx` usam a `Marca` (o padrão da
   tela sem sessão, 08/12-4), não a função.
2. **A máscara** (fato 11): um literal a mais, e **43 casos**, não 41 (os dois a mais são da F56 e da F61). O critério 11 vale
   para os 43, sem asserção mudada.
3. **"Filial" × "unidade"** (fato 13): uma ocorrência a menos, pela contagem por método (a ordem não diz o comando). Nada muda
   (08/12-2).
4. **As frases da empresa** (fato 14): a da porta já estava resolvida; a contagem de arquivos depende do grep, e vale a da
   árvore de sintaxe.
5. **O tempo** (fato 17): o ar de hoje é mais lento que o da v1.80.1 medida na entrega dela (mesmo código). A régua (PLAN §5)
   usa o de HOJE: mediana dos p50 logados 459,3 ms → teto 528 ms.
6. **A linha de base** (fato 19): um arquivo e 26 casos a mais que a do fecho da F70 (os da v1.80.1).

E dois pontos em que a execução diverge do texto da ordem, cada um com o motivo na ata:
- **O smoke conserta um marcador da própria fase depois do congelamento** (ata (w)). O conserto vai no PR da contração, porque o
  PR de código só aceita `docs/**` e `CHANGELOG.md` depois do `d372078a`.
- **O comentário de `marcaDaEmpresaNaSessao`** declara uma leitura possível a mais dentro de Server Action (ata (u), A1). É
  desvio declarado da decisão 10 ("sem leitura nova").

---

# 5. As decisões

**Do Johnny, aplicadas:** 08/12-1 (a cor só na moldura), 08/12-2 ("filial" fica), 08/12-3 (o crédito do produto), 08/12-4 (as
telas sem sessão com a WAP até a F73); as herdadas 13/11-2 (expandir e contrair), a decisão 5 da F56 (o formato do patrimônio
fora do banco) e a 11 da F67 (a recusa do termo pela `0192`).

**As vinte e duas decisões da fase** estão no PLAN §3 e na ata (`DECISOES.md`, 2026-12-08 · F70B (v1.81.0), itens (a) a
(x) neste PR; o fecho acrescenta os seguintes). As que mudam ou detalham o que a ordem ou o PLAN escreveram:
- (a) o layout da porta não chama `notFound()`;
- (b) o filtro da tabela do relatório tira a régua do próprio patrimônio da linha;
- (d)/(e) a compra e a correção de patrimônio leem a régua da empresa da filial;
- (f) a carga global do go-live fica com 7;
- (i) as contradições do agente das travas contra o PLAN;
- (k) a trava 8 por consulta: 89 entradas e 94 leituras, e as duas lacunas reais corrigidas no código;
- (o) o ruído de antialias na comparação de pixels;
- (r) o "termo onde estava" medido pela prop no payload;
- (u) a revisão adversarial: três correções antes do congelamento, o resto decidido ou no backlog (§11);
- (w) o marcador do aviso de termo no smoke passa a ser o elemento, não a frase (o `/versoes` cita a frase);
- (x) o `database.ts` à mão é o que produção gera, bloco a bloco.

---

# 6. As tabelas-verdade

No [`PLAN-F70B.md`](PLAN-F70B.md): §2.1 a identidade, §2.2 a cor e a moldura, §2.3 a máscara, §2.4 o termo, §2.5 as frases,
§2.6 as travas. Nenhuma linha ficou sem destino.

---

# 7. O apply: o ensaio e produção

## 7.1 O gate

O SHA de código congelado é o `d372078a` (PLAN, linha 12). O CI sobre o `5d344834` (o mesmo código, mais docs) ficou verde às
13:44:33: `verificar` e `banco-sem-docker`, com os roteiros, o injetor e o `db:types:diff`. O primeiro apply no ensaio foi às
13:45:04. Cada migration foi aplicada pelo `apply_migration` do MCP, com o texto LF exato do arquivo e o `name` certo
(`empresa_sigla`, `contexto_com_marca`, `porta_marca`, `colaboradores_por_empresa`), uma por vez. Cada uma teve a prova de
catálogo antes da seguinte. Os instrumentos são [`instrumentos.sql`](f70b-evidencias/instrumentos.sql) (o "antes") e
[`instrumentos-depois.sql`](f70b-evidencias/instrumentos-depois.sql) (a prova viva). Só saem contagens, hashes, nomes de
esquema e a marca da WAP.

## 7.2 Os applies

| Migration | Ensaio (ledger) | Produção (ledger) | O que se conferiu, igual nos dois |
|---|---|---|---|
| `0237` `empresa_sigla` | 13:45:04 | 13:54:02 | `sigla text NOT NULL` sem default; 11 constraints, o CHECK `^[A-Z][A-Z0-9]{1,5}$`; comentário `e6571793…`; a WAP com `WAP`; funções, policies, `anon` e a porta iguais |
| `0238` `contexto_com_marca` | 13:45:41 | 13:54:32 | prosrc `5b079d1e…` (871); definer, stable, `search_path` vazio, dono `postgres`, EXECUTE só `postgres` + `authenticated`; comentário `2d4e6506…`; definer 83 → 84; as 135 de antes byte a byte (`b6f2c02f…`) |
| `0239` `porta_marca` | 13:50:26 | 13:56:19 | prosrc `8ab767af…` (27.780); EXECUTE só `postgres` + `anon`; comentário `a9258bda…`; `anon` = as duas de sempre; as 134 fora da fase `ef98ae5a…` |
| `0240` `colaboradores_por_empresa` | 13:51:11 | 13:58:52 | prosrc `52226b0d…` (1.861), invoker; comentários `287f1ccf…` e `4e0b8ec3…`; as 7 colunas da `v_colaboradores_textos`; a view nova sem `anon`; funções 137, definer 84 |

**A paridade ensaio × produção** (14:00): funções 137 / `37c1fdc1…` nos dois; policies 62 / `4b479600…`; as 10 views de
`public` / `319da4cc…`; `empresas` com as mesmas colunas e constraints. Produção recebeu as migrations ~1 h 07 depois do commit
delas (12:47), dentro das 24 h.

## 7.3 A prova viva

| | Ensaio | Produção |
|---|---|---|
| contas vivas (as da plataforma inclusive) | 5 | 14 |
| `contexto_com_marca` × `contexto_da_sessao`, conta a conta (n, escolhida, cargo, forjado, a WAP pedida) | divergência 0; md5 `aa1a6564…` = o "antes" | divergência 0; md5 `1eb180e0…` = o "antes" |
| a marca de toda linha | `wap:WAP:#eda100:7:t` ×3 (2 contas sem empresa: nenhuma linha) | `wap:WAP:#eda100:7:t` ×14 |
| o forjado (um uuid que não é empresa) | cai na WAP | cai na WAP, em todas as 14 |
| a porta como `anon` | `marca`/wap → WAP, `#eda100`; inexistente → recusa `empresa`; `porta` na forma antiga | igual |
| `v_colaboradores_textos` / `…_consolidacao` | 780 `816c2505…` / 1 `7fb11ca6…` = o "antes" | 979 `5035ff5f…` / 2 `ed292ed5…` = o "antes" |
| a view nova por filial, somada | 780/1.344 = a consolidação | 979/2.066 = a consolidação |
| a segunda empresa de FIXTURE (Beta, régua 6, `#2a0a6b`, sem modelo), numa transação que termina em raise | a marca e a régua de CADA linha; a escolha muda a escolhida; o termo só na WAP; as contagens depois = as de antes | não roda (nenhuma segunda empresa em banco vivo) |

## 7.4 As 13 checagens e os advisors

As 13 checagens ficaram iguais ao "antes" nos dois bancos. Em produção: `backup_orfao 12 · arquivo_termo_orfao 3 ·
conflito_entre_filiais 54 · detentor_em_estado_sem_dono 1`, as outras 0. No ensaio: `operador_sem_filial 1`, as outras 0.
Advisors de segurança, iguais nos dois:
- `anon_security_definer` 2 (igual);
- `authenticated_security_definer` 50 → **51**: a `contexto_com_marca`, pelo desenho (PLAN §4). Volta a 50 na contração;
- `rls_enabled_no_policy` 8 (igual);
- a proteção de senha vazada 1 (igual).

## 7.5 Os tipos

Os tipos gerados de PRODUÇÃO pelo MCP batem, bloco a bloco, com o `database.ts` escrito à mão (ata (x)). A comparação
normaliza os dois traços do gerador do MCP que o CLI não emite. Nada foi copiado por cima.

## 7.6 A contração (`0241`, PR #116)

A `0241` derruba a `contexto_da_sessao(uuid)`, a função antiga do contexto. Ela ficou de pé durante o deploy, para o app
velho. O PR #116 tirou também os roteiros e os tipos dela e teve o CI verde no `72bfe355`. A janela é o `pg_stat_statements`
da antiga (papel `authenticated`), com `dealloc` e `stats_reset` iguais entre as leituras. As evidências estão em
[`F-ensaio/ensaio-08-12.txt`](f70b-evidencias/F-ensaio/ensaio-08-12.txt) e
[`G-producao/producao-08-12.txt`](f70b-evidencias/G-producao/producao-08-12.txt).

| | Ensaio | Produção |
|---|---|---|
| T0 (logo depois do deploy) | 14:29:07 · 4 | 14:24:13 · 1.507 |
| T1 (logo antes do apply) | 15:00:34 · 4 (**Δ 0**) | 15:11:24 · 1.508 (**Δ +1**: uma aba presa à v1.80.1) |
| a decisão | o portão passou | o portão reprovou; o Johnny mandou aplicar mesmo assim (ata (dd)) |
| o apply (ledger) | `20261208150047` | `20261208151409` |
| md5 dos statements | `be4d022e…` = o arquivo | `be4d022e…` = o arquivo |
| funções · definer | 137 · 84 → **136 · 83** | 137 · 84 → **136 · 83** |
| `fn_md5` depois | `56c31c30…` (= o "sem a antiga" de antes) | `56c31c30…` (= o ensaio) |
| policies, porta, views, `empresas`, executáveis por `anon` | iguais | iguais |
| advisor `authenticated_security_definer` | 51 → 50 | 51 → 50 |
| 13 checagens | iguais (`operador_sem_filial` 1) | os números travados |
| conferidor | 250 pontos · 0 recusadas · os 3 de sempre do ensaio | 274 pontos · 115.596 linhas · 0 recusadas · 0 reprovados |
| smoke | — | 115 OK · 1 aviso (kit) · 0 falha |

**A espera planejada e por que não aconteceu.** O plano era esperar o teto da Skew Protection, que a F68B trata como 12 h
(ata (z)), e aplicar em produção depois das 02:24 de 09/12. Às 15:05 o Johnny perguntou por que esperar e, ouvido o motivo,
mandou aplicar. A releitura antes do apply achou a chamada nova. O apply ficou parado, e a decisão voltou a ele com o custo:
quem estivesse na aba velha veria o painel de falha do contexto no próximo clique, até o F5, sem perda de dado. Ele mandou
aplicar.

**Depois do drop:** os logs da API (`edge_logs`, só contagens por 15 min) mostram a única chamada à antiga, depois do deploy,
entre 15:00 e 15:11, ainda com a função de pé. Depois das 15:14:09, nenhuma: até as 15:21:29 foram 147 chamadas à `contexto_com_marca` e 0 à antiga.

---

# 8. O tempo por rota

O `medir.mjs` rodou com a v1.81.0 no ar, 11 rodadas round-robin, das 14:26:05 às 14:28:06
([`G-producao/tempo-depois.json`](f70b-evidencias/G-producao/tempo-depois.json)). A comparação foi feita contra
[`antes/tempo-antes.json`](f70b-evidencias/antes/tempo-antes.json) (10:58–11:02), pela régua do PLAN §5. Os dois lados são
posteriores à v1.80.1, então a régua vale (a memória do TTFB de ~4 s).

| Medida | Antes | Depois | Teto | |
|---|---|---|---|---|
| mediana dos p50 das 15 rotas logadas | 459,3 ms | **451,3 ms** | 528 ms | ✅ |
| rotas acima do teto delas — max(1,30 × o antes, o antes + 150 ms) | — | **0** | 0 | ✅ |
| a maior subida: `/itens/historico` | 410,4 ms | 476,2 ms | 560,4 ms | ✅ |
| `/ativos/[id]` | 459,3 ms | 491,5 ms | 609,3 ms | ✅ |
| `/admin/colaboradores` (lê a view agrupada por empresa, `0240`) | 507,7 ms | 538,7 ms | 660,0 ms | ✅ |
| a porta `/r/wap/relatorios/acesso` (o pedido `marca`, `0239`) | 142,4 ms | 144,5 ms | 292,4 ms | ✅ |
| `/login` | 52,4 ms | 42,7 ms | — | ✅ |
| falhas | 0 | 0 | 0 | ✅ |

Dentro da régua na primeira medida, sem remedição. A troca do contexto (`contexto_com_marca` no lugar da
`contexto_da_sessao`, chamada em todo request) não pesa: a função nova é a antiga mais quatro colunas da mesma linha de
`empresas`.

---

# 9. O conferidor e o smoke

**O conferidor de formas** (a conta do smoke, só contagens), contra os dois bancos depois dos applies:
- **ensaio:** 250 pontos, 88.238 linhas, 0 recusadas, e os 3 reprovados de sempre do ensaio (a conta do smoke lá é
  `consulta`, e o ensaio não tem colaborador);
- **produção:** 274 pontos, 115.596 linhas, 0 recusadas, 0 com erro, 0 reprovados. Os pontos da fase: `auth.contexto-com-marca`
  (sem empresa pedida e com a legada) 1 linha cada; `colaboradores.resumo-consolidacao` 10 linhas;
  `colaboradores.grupos-a-consolidar` 979.

**O smoke** saiu da branch, com o app velho (v1.80.1) ainda no ar e `--app-antes-da-f70b`. Ele prova que o banco novo não
quebra o app velho:
- **1ª rodada** (14:01): 114 OK, 1 aviso, 1 falha. A falha foi no `/versoes`: a checagem nova do aviso de termo achava a
  FRASE, e o histórico de versões a cita desde a v1.73.0. Era falso positivo do instrumento, provado pelo código no ar (ata
  (w));
- **o conserto** (`3a52e10a`, no PR da contração): o marcador passa a ser o elemento cujo texto inteiro é a frase;
- **2ª rodada** (14:08): **115 OK, 1 aviso, 0 falha**. O aviso é o de sempre: produção não tem kit, então a RLS de
  `kits_modelos` para `anon` não se comprova.

Smoke e conferidor rodaram em série, nunca juntos: o `signOut()` do conferidor derrubaria a sessão do smoke.

**O smoke pós-deploy** (14:24, com a v1.81.0 no ar, sem a flag) saiu da branch da contração, que já tem o marcador
consertado. Resultado: **115 OK, 1 aviso (o do kit), 0 falha**. Em toda rota logada, os quatro marcadores da WAP estão no
HTML de produção:
- o chip `WAP`;
- o título "… · Estoque TI WAP";
- a variável `--marca-acento:#eda100` com o texto `#000000`;
- o botão de termo em `/movimentacoes/nova` (`emiteTermo` verdadeiro, nenhum aviso de termo indisponível).

**Depois da contração em produção** (15:14:38–15:17:11, em série):
- **o smoke**, da branch da contração, sem a flag, deu 115 OK, 1 aviso (o do kit) e 0 falha. É linha a linha igual ao smoke
  pós-deploy, bytes e tempos à parte;
- **o conferidor** deu 274 pontos, 115.596 linhas, 0 recusadas e 0 reprovados, igual à rodada de antes da contração, com
  `auth.contexto-com-marca` em 1 linha.

No ensaio, o conferidor depois da contração deu o mesmo resultado de antes: 250 pontos, 0 recusadas, os 3 reprovados de
sempre.

---

# 10. As sabotagens e a contagem final

## 10.1 As sabotagens

A sabotagem quebra o código pronto de propósito e confere se a trava acusa; é diferente dos vermelhos de antes da
implementação, que estão em `B-travas/`. A a H foram rodadas num worktree temporário no `d372078a`, cada uma vermelha com a
quebra e verde depois de desfeita. A saída real está em [`H-sabotagens/`](f70b-evidencias/H-sabotagens/). I, J e K são
mutações do injetor, e L é a saída do CI (ata (aa)).

| | A quebra | Quem acusou | Vermelhos |
|---|---|---|---|
| **A** | `derivarCoresDaMarca` devolve a cor crua, sem a busca | `cor.test.ts`: o azul escuro, o cromo sobre ele mesmo e a varredura do cubo (com a cor e o par) | 3 |
| **B** | a busca gira o matiz ~20° (0,35 rad) | `cor.test.ts`: a varredura (matiz preservado) | 1 |
| **C1** | o texto do chip sempre branco | `cor.test.ts` (a WAP sai `#eda100` com `#000000`) e `marca-da-empresa.test.tsx` (as variáveis de hoje) | 5 |
| **C2** | o acento da WAP com +1 no azul (`#eda101`) | os mesmos dois arquivos | 10 |
| **D** | o selo de status consumindo `bg-marca-acento` | `moldura.test.ts`: nenhum outro arquivo consome o token | 1 |
| **E** | o `cor_acento` cru interpolado no `<style>` | `marca-da-empresa.test.tsx`: as fixtures malformadas (fechar o `style`, hex curto, sem `#`) e a de injeção | 8 |
| **F1** | `formatoPatrimonio(7, …)` fixo na compra | `patrimonio-regua.test.ts`: a catraca do 1º argumento | 1 |
| **F2** | `schemaCompra()` sem a régua | `patrimonio-regua.test.ts`: a catraca da aridade | 1 |
| **G** | a régua lida do corpo do pedido | `patrimonio-regua.test.ts`: nunca de `FormData`/`searchParams`/corpo | 1 |
| **H1a** | a ficha ignora `emiteTermo` no "Gerar termo" | `termos-da-ficha.test.tsx` | 1 |
| **H1b** | o painel de sucesso ignora `emiteTermo` | `painel-sucesso.test.tsx` | 2 |
| **H2** | uma lista de empresas com termo em TypeScript | `disponibilidade.test.ts`: a trava da fonte | 1 |
| **I** | `contexto_com_marca` aceita o `p_empresa` forjado (M1) | `isolamento_tenant.sql` `F70B-a`, na mesa e no CI | ✗ F70B-a |
| **J** | o pedido `marca` responde ao slug inexistente com a marca da WAP, em vez da recusa (M3) | `porta_marca.sql` `M3`, na mesa e no CI | ✗ M3 |
| **K** | a função de textos sem a partição por empresa (M5) | `colaboradores_por_empresa.sql` `K1`, na mesa e no CI | ✗ K1 |
| **L** | o `F70B-desfaz.sql` à frente das cadeias de rollback | [`L-rollback-ci.txt`](f70b-evidencias/H-sabotagens/L-rollback-ci.txt): `f70b_rollback` rb0–rb7 e os rollbacks F62 a F70 com 0 falha (job 147624975478) | 0 falha |

As cinco mutações da F70B (M1 a M5, com M2 = a marca da escolhida em toda linha e M4 = o termo sempre) morreram na mesa PGlite
([`E-injetor/mesa-pglite.txt`](f70b-evidencias/E-injetor/mesa-pglite.txt)) e no CI do código congelado (234/234).

**Os limites declarados:**
- a comparação de pixels da C não rodou, porque precisa do navegador e da prévia. Quem acusa a WAP mudada são
  `cor.test.ts` e `marca-da-empresa.test.tsx`; `identidade-por-empresa.test.ts` cobre sigla e texto, não cor;
- a D foi feita só com o selo, sem o âmbar de pendência nem o gráfico;
- a J foi provada pela variante do slug inexistente. A variante "a marca de outra empresa" é o cenário `M2` de
  `porta_marca.sql` (a Alfa pelo slug dela sai `ALFA`), mas não ganhou mutação própria;
- a K foi provada pelo roteiro; a trava 8 do leitor direto (TypeScript) não foi sabotada à parte;
- a F1 citou um `compras.test.ts` que não existe, e o Vitest o ignorou; quem acusou foi a catraca.

## 10.2 A contagem final, antes × depois

| | Antes (v1.80.1) | Depois (v1.81.0) |
|---|---|---|
| testes (Vitest) | 324 arquivos · 10.002 casos | **340 arquivos · 10.339 casos** (CI, run 48108012754) |
| roteiros e asserções do CI | 77 · 1.660 (run 48064848426) | **82 · 1.719** |
| mutações (teto) | 229/229 | **234/234** |
| a varredura da cor | — | 6.096 cores em 615 ms no CI (alvo < 5 s); 1.752 alteradas; pior Δ de matiz 1,48°; 0 reprovadas |
| funções em `public` · `security definer` | 135 · 83 | 137 · 84 (contração: 136 · 83) |
| executáveis por `anon` | inalterado (nenhuma função `anon` nova; a porta ganhou um pedido) | inalterado |
| policies | 62 · md5 `4b479600…` | iguais (nenhum texto de policy mudou) |
| colunas de `empresas` | sem `sigla` | `+ sigla` (`WAP`, NOT NULL, CHECK de forma) |
| advisors: `anon_security_definer` · `authenticated_security_definer` · `rls_enabled_no_policy` · senha vazada | 2 · 50 · 8 · 1 | 2 · **51** · 8 · 1 (contração: 50) |
| contexto conta a conta | — | 14 contas, divergência 0, nos dois bancos; o forjado recusado; a porta OK |
| views de colaboradores | 979 · `5035ff5f…`; 2 · `ed292ed5…` | iguais, nos dois bancos; a por filial 10 linhas (979/2.066) |
| pixels da WAP | as fotos de antes | iguais, por tela e tema ([`depois/comparacao-wap.txt`](f70b-evidencias/depois/comparacao-wap.txt)) |
| as 13 checagens | `backup_orfao 12 · arquivo_termo_orfao 3 · conflito_entre_filiais 54 · detentor_em_estado_sem_dono 1`, as outras 0 | iguais |
| conferidor | — | ensaio 250 pontos/88.238 linhas/0 recusadas; produção 274/115.596/0 recusadas, 0 reprovados |
| tempo por rota | mediana dos p50 459,3 ms | 451,3 ms (§8) |

---

# 11. As revisões adversariais

**A revisão do código** (13:08–13:40) leu o SHA `b8b294de` em contexto limpo, com três lentes opus (banco, marca, régua) e um
cético opus. Trouxe 23 achados: 1 alto, 5 médios e 17 baixos, nenhum crítico. O detalhe de cada um está na ata (u).

| Achado | Lente | Destino |
|---|---|---|
| a busca das tabelas do relatório não achava "WAP1234" (`\d` num template literal) | régua, ALTO (o cético confirmou e rebaixou para médio; a fase o manteve alto) | corrigido em `d372078a`, com `casa-busca.test.ts` (6 casos vermelhos sem a correção) |
| o "Selecionar todos" da fila oferecia "Confirmar assinatura" para empresa sem modelo | marca, médio | corrigido, com `fila-pendencias-lote-termo.dom.test.tsx` (2 vermelhos sem a correção) |
| o comentário "nenhuma leitura nova" de `marcaDaEmpresaNaSessao` | banco, médio (A1) | o texto corrigido; levar o contexto na `Autorizacao` vai para o backlog |
| `termo_bloqueado.sql` com `sigla 'EMPB'` no INSERT | banco (A3) | decidido: desvio forçado pela `sigla` NOT NULL, nenhuma asserção mudou |
| a ficha mantém "Confirmar assinatura" de termo já gerado | marca | decidido: a letra do §2.4 |
| o seletor "Termo de responsabilidade" da nova movimentação | marca | decidido: registra o termo em papel, não gera |
| o selo "N" abaixo de 4,5:1 em 647 de 4.096 cores (pior 3,76:1; WAP 7,88:1) | marca | backlog, antes da segunda empresa real (F73) |
| o `F70B-desfaz.sql` só vale com uma empresa | banco (A8) | anotado no Anexo F70B do runbook |
| os demais baixos (travas pela forma, lacunas de teste, exemplos) | as três | backlog nomeado (ata (u)) |

**O que a revisão não prova:** ela leu o código e não rodou nada contra banco vivo. As provas vivas estão no §7.

---

# 12. Os 25 critérios, autoverificados

| # | Critério | | A prova |
|---|---|---|---|
| 1 | lint, test, typecheck, build, contraste, `verificar:actions`; no CI, roteiros, injetor e `db:types:diff` | ✅ | CI do `5d344834` (= o `d372078a` + docs), run 48108012754: os seis passos do `verificar` verdes ([`build-ci.txt`](f70b-evidencias/G-producao/build-ci.txt), colado por inteiro); `banco-sem-docker` com 82 roteiros/1.719 asserções, 234/234 e a deriva verde. A contração: o CI do #116 verde no `72bfe355` (run 48118799489) |
| 2 | o PLAN com os 19 fatos, as tabelas-verdade, as 22 decisões e as ordens, antes do primeiro commit de código | ✅ | `b1fc1b1d` (11:18), antes de qualquer commit em `supabase/`, `src/` ou `scripts/` (§2) |
| 3 | o "antes" nos dois bancos, o tempo com a régua escrita antes e as fotos | ✅ | [`antes/`](f70b-evidencias/antes/), refeito antes de cada apply (§7.1) |
| 4 | migrations da `0237`, cabeçalho, rodapé, `db:lock`; ADITIVAS, a contração depois do deploy; recriação nominal; sem policy, `cascade`, DDL dinâmica ou backfill | ✅ | `0237`–`0240` ADITIVAS; `RECRIACOES_AUTORIZADAS['0239']`; policies 62 com o md5 igual; a `0241` (DESTRUTIVA, sem `if exists` nem `cascade`), depois do deploy: às 15:00:47 no ensaio e às 15:14:09 em produção, com o md5 dos statements igual ao do arquivo nos dois |
| 5 | a sigla | ✅ | a coluna com o CHECK nos dois bancos; a WAP com `WAP` pelo default que sai na mesma migration |
| 6 | o contexto novo: ACL, as mesmas linhas mais a marca, o forjado, o conta a conta, uma vez por request; a antiga fora dos dois bancos | ⚠️ | ACL e md5 iguais nos dois bancos (§7.2); 14 contas com divergência 0 (§7.3); o forjado `F70B-a` no CI e no bloco 6; **1,00 chamada por request** (195 requests do `medir.mjs` = Δ 195 no `pg_stat_statements`, 14:36–14:38). **A antiga saiu dos dois bancos** (136 funções, `to_regprocedure` nulo). A prova de que nada a chamava passou no ensaio (Δ 0) e na estática (0 chamada no código). **Em produção, não passou:** Δ +1 entre 14:39 e 15:11, de uma aba presa à v1.80.1. O drop foi feito por decisão do Johnny, com o custo à vista (ata (dd)); depois dele, nenhuma chamada à antiga nos logs da API (§7.6) |
| 7 | a identidade por empresa; as telas sem sessão com a WAP; o nome do produto e o crédito | ✅ | as fotos das quatro empresas; os marcadores do smoke; `confinamento-viewer` e `fronteira-viewer` verdes no CI |
| 8 | a cor | ✅ | `moldura.test.ts` (6 arquivos, 9 usos); a varredura (6.096 cores, 0 reprovadas, pior Δ de matiz 1,48°); `marca-da-empresa.test.tsx` (o cru nunca chega ao CSS; o `<style>` na forma exata `:root{…}`, de onde os portais do Radix no `<body>` herdam); [`contraste-moldura.json`](f70b-evidencias/depois/contraste-moldura.json) |
| 9 | nada mudou para quem opera a WAP | ✅ | os pixels iguais por tela e tema (o antialias explicado, ata (o)); os quatro marcadores no HTML de produção; o tempo na régua (§8); as 13 checagens iguais; o conferidor com 0 recusadas |
| 10 | a porta | ✅ | `porta_marca.sql`; o bloco 7 em produção; os executáveis por `anon` iguais; o slug inexistente sem dado |
| 11 | a máscara | ✅ | `patrimonio-sql.test.ts` verde; a catraca (F1, F2 e G vermelhas na sabotagem); os 43 casos (a ficha dizia 41; o PLAN mediu 43) sem asserção mudada; régua 6 e 7 |
| 12 | o termo na tela | ✅ | `empresas_com_modelo_de_termo()`; H1a, H1b e H2 vermelhas na sabotagem; `termo_bloqueado.sql` verde (o `sigla 'EMPB'` do INSERT, ata (u)) |
| 13 | "filial" fica | ✅ | 08/12-2 na ata e na ficha; nenhum texto de tela nem de ajuda mudou |
| 14 | as frases da empresa | ✅ | o censo com destino (PLAN §1); `sem-sigla.test.ts` com a lista permanente contada; o login mantido (08/12-4) |
| 15 | o que a F70 deixou | ✅ | a trava 8 por consulta (ata (k)); a `0240` com a WAP igual (979 · `5035ff5f…`, 2 · `ed292ed5…`) e `TETO_DAS_LACUNAS` 0; as exceções por arquivo; o gatilho em 32 px (ata (p)) |
| 16 | os advisors declarados; a paridade | ✅ | `authenticated_security_definer` 50 → 51 (declarado) e 51 → 50 na contração, nos dois bancos; o resto igual. Funções, policies, views e `empresas` iguais nos dois bancos, antes e depois da contração (`fn_md5` `56c31c30…` nos dois) |
| 17 | o rollback ensaiado, com a ordem escrita; F62 a F70 medidos | ✅ | `f70b_rollback` rb0–rb7 e as cadeias F62 a F70 com 0 falha ([`L-rollback-ci.txt`](f70b-evidencias/H-sabotagens/L-rollback-ci.txt)); a ordem no §1.2 e no Anexo F70B |
| 18 | o injetor | ✅ | 229 → 234 no número exato; 234/234 pelo cenário nomeado; quarentena 2 de 236 |
| 19 | `database.ts` só no que a fase mudou; `db:types:diff` verde | ✅ | igual aos gerados de produção bloco a bloco (§7.5); a contração tirou só o bloco da antiga (#116), com o `db:types:diff` verde no CI dele |
| 20 | os documentos | ✅ | a ficha F70B, as notas F70C/F71/F73, a MATRIZ, o `ADR-002` §25, a `ARQUITETURA.md`, o Anexo F70B do runbook, os aninhados, os índices e a ata |
| 21 | nenhuma dependência; os intocados; nenhuma linha de base subiu | ✅ | `git diff v1.80.1 origin/main` vazio em `.github/workflows/**`, `CLAUDE.md`, `src/lib/ajuda/conteudo/**`, `package-lock.json` e `scripts/smoke/linha-de-base.json` |
| 22 | `1.81.0`, CHANGELOG, registry e a tag | ✅ | `/api/saude` responde `1.81.0` (`92aa63a` no deploy da fase, `2b08c90` depois do #116); `package.json`, `CHANGELOG.md` (✅) e `registry.ts` com a entrada; a tag anotada `v1.81.0` no commit do merge do PR de documentação, publicada com `git push origin v1.81.0` |
| 23 | as sabotagens A a L | ✅ | §10.1 e [`H-sabotagens/`](f70b-evidencias/H-sabotagens/), com os limites declarados |
| 24 | nenhum dado real | ✅ | fixtures fictícias; de produção, só números, nomes de esquema e hashes; ninguém abriu o `.env.local` (as credenciais entram por `--env-file`) |
| 25 | o relatório no padrão | ✅ | o roteiro do Johnny no topo, a tabela de tempo, o estado de repouso e o "não prova" |

---

# 13. O estado de repouso

Se o projeto parar aqui por dois meses:
- **a WAP é a única empresa.** A tela é a de antes da fase: o chip `WAP`, o amarelo, o título, os 7 dígitos e o termo;
- **nada agendado por esta fase.** A sonda de deriva fica limpa depois da contração. A Parte B segue vermelha pelos 2 achados
  de dados do #84, como antes;
- **o `<style>` da moldura** é escrito por request a partir do contexto; uma mudança de cor por migration vale no request
  seguinte, sem deploy;
- **os tipos** batem com os gerados de produção, bloco a bloco (§7.5); os comentários "F70B hand-fix" ficam, como os das
  fases anteriores.

---

# 14. O que este relatório NÃO prova

- **Que uma segunda empresa real funciona.** Foi provado com fixtures: no CI, na mesa, nas fotos e numa transação desfeita no
  ensaio. Nenhuma segunda empresa existe em produção.
- **O pixel da produção real.** Não há captura de tela de produção; a prova é a prévia estática e os marcadores no HTML.
- **O hover e a animação.** A prévia congela; o hover do CTA é provado pela conta da derivação (P3, o acento a 90%), não por
  foto.
- **O leitor de tela em todo navegador.**
- **Que a régua 6 funciona com patrimônios reais de outra empresa.** Foi provada com fixture.
- **Nada sobre os dados do #84.** As 13 checagens só foram lidas.

---

# 15. Pendências e backlog nomeado

- **F70C:** os domínios e o convite com a marca no topo (a ficha diz o que muda); o resto do backlog da F70.
- **F71 (a spec e o `CLAUDE.md` da raiz):** "filial" fica (08/12-2); a cara da empresa; o "Patrimônio no formato canônico
  (`WAP0004491`)" das convenções da raiz passa a depender da régua da empresa. **E a ajuda** (`src/lib/ajuda/conteudo/**`,
  proibida nesta fase), onde o texto vale para a WAP mas fica impreciso para outra empresa:
  - "prefixo mais 7 dígitos" em `identidade-do-equipamento.ts:29`, `mensagens-de-erro.ts:105` e `cadastrar-compra.ts:108`;
  - o "botão amarelo do topo" e a "barra amarela" em `mapa-das-telas.ts:70`, `:81`, `:181` e
    `entregar-emprestar-reservar.ts:76`;
  - `termos-de-responsabilidade.ts:82` e `:120`, que não dizem que o botão some para empresa sem modelo.
- **F73:** as telas sem sessão com a marca da WAP, a revisitar com o cliente real (08/12-4); a tela de configurar sigla, cor e
  régua; a segunda empresa real.
- **Da casa, fora da moldura:** os usos de conteúdo do amarelo sobre o fundo claro (os usos 10–13, 19 e 20–22 do censo da
  cor, a 2,17:1 contra 3:1 de não-texto) — não são da empresa e ficam como estavam (ata (t)).
- **Entregas avulsas e o backlog das fases anteriores:** sem mudança (o #84; os relatórios como as rotas mais lentas depois da
  v1.80.1; a lista do RELATORIO-F70 §15).
