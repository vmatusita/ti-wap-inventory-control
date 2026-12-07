# F70: a revisão adversarial do PLAN

Data: 07/12/2026. Alvo: `docs/PLAN-F70.md` no commit `8359b401`, lido contra o código do mesmo SHA.

**Como foi feita.** Três lentes, cada uma num revisor independente:
- **a empresa no app:** o cookie, o contexto, a guarda e os 66 usos;
- **o recorte e as rotas:** os leitores, o Consolidado e o aviso;
- **o banco e as travas:** as migrations, os índices, o rollback, o injetor e os catálogos.

Cada achado crítico ou alto passou por um cético, com a instrução de refutar. O cético devolve "refutado", ou a severidade que
considera certa, com a evidência.

**O que ninguém fez:** ler ou escrever banco (a revisão foi só de disco), abrir o `.env.local`, usar a API de Auth. Este
arquivo não tem nenhum dado real: só nome de arquivo, linha de código, nome de objeto de esquema e contagem.

**O resultado.** 45 achados: 1 crítico, 16 altos, 16 médios e 12 baixos. O cético viu os 17 críticos e altos e não refutou
nenhum. Ele manteve o crítico e 8 altos, e rebaixou 8 altos para médio. Depois do cético ficam 1 crítico, 8 altos, 24 médios
e 12 baixos. **Os 45 estão aplicados no PLAN**, inclusive os médios e os baixos, porque cada um custava uma frase, uma linha
de tabela ou uma regra de teste. O resumo está no PLAN §12.

Legenda da severidade: "revisor → cético". Sem seta, o cético não foi chamado (médio ou baixo). Os ids abreviam os da saída
da revisão: `eapp` é a lente "a empresa no app", `rr` é "o recorte e as rotas" e `bt` é "o banco e as travas".

## A lente "a empresa no app" (18)

| Id | Severidade | O achado | Onde ficou no PLAN |
|---|---|---|---|
| eapp-1 | alta → média | **A aba velha.** Uma action de destino S lê a empresa do cookie no envio, e não a da tela que desenhou o formulário. Depois de trocar para B em outra aba, um envio da aba de A grava em B, e a trilha registra B. O cético rebaixou: o cookie não autoriza nada, e a escrita vale onde a pessoa tem direito. Ainda assim, é retrabalho | decisão 5, "a empresa do render viaja com o formulário"; trava 9 (§5); commit 5 |
| eapp-2 | alta → média | **O seletor e o botão do aviso se contradizem.** O botão "Abrir na <B>" passaria por `destinoDaTroca`, que manda o registro para a lista, e nunca voltaria ao registro | decisão 7, os dois modos; decisão 8 |
| eapp-3 | alta → média | **A troca não confere com o banco antes de gravar o cookie,** como pede o critério 6 da ordem. Divergência menor: a ordem diz "devolve a rota", e o PLAN faz `redirect` | decisão 7, a confirmação antes do cookie; o redirect fica e vai para a ata |
| eapp-4 | alta (mantida) | **O slug de filial só é único dentro da empresa.** O recorte por slug faria a fila de pendências e os conflitos de A trazerem linhas de B | §2.4: a fila e os conflitos por id e por empresa; decisão 11, a `0234` |
| eapp-5 | média | "As leituras por request ficam iguais" não se sustentava. Com a lista de slugs, o layout faria contagem por lista e varredura a mais em toda rota | decisão 4, o número esperado; decisão 6, o recorte da empresa com uma condição só |
| eapp-6 | média | A guarda e o corpo da action leriam a sessão duas vezes. O teste "a RPC é chamada uma vez" reprovaria, e os dois poderiam ler momentos diferentes | decisão 5: a guarda devolve a empresa, e a action usa `aut.empresaId` |
| eapp-7 | média | Uma falha da RPC seria indistinguível de "sem empresa", e o operador receberia a ordem de relogar | decisão 5: três desfechos, e a falha vira `MSG_FALHA_AO_CONFERIR` |
| eapp-8 | média | `exigirEscrita`/`exigirEscritaEm` não diziam de que empresa sai o cargo. O atalho de admin confere só a primeira filial do lote | decisão 5: o cargo na empresa da filial, e o lote de uma empresa só; o caso P4 (§2.1) |
| eapp-9 | média | O PLAN não definia a fonte das unidades do recorte, e escrevia `tipo` onde o campo real é `alcance` | §2.4: `unidadesDaEscolhida()`; decisões 4 e 6 |
| eapp-10 | média | A regra contra redirecionamento aberto deixava passar formas que o navegador normaliza | decisão 7, a forma canônica, com os casos na tabela de teste |
| eapp-11 | média | `escolherEmpresa` não tinha guarda decidida para a trava `guardas-de-action` | §5: `exigirPapel` com o piso `consulta`; decisão 7 |
| eapp-12 | média | "A F70B acrescenta colunas na mesma função" quebraria a forma `strictObject` na janela entre a migration e o deploy | §10: a F70B cria uma função nova; decisão 1 |
| eapp-13 | baixa | `Operador` não ganhava `empresaId`, e `Permissoes` depende dele | decisões 5 e 14 |
| eapp-14 | baixa | O logout também mexe no cookie (apaga), e uma trava "só a action grava" o reprovaria | decisão 3: quem grava e quem apaga |
| eapp-15 | baixa | `listarFiliais` já aceita um client opcional, que 5 chamadas passam | §2.4: mantém `(client?)` |
| eapp-16 | baixa | Pequenas incoerências de classe em #34, #37, #41 e #56 | §2.3: #56 S/F; #37 e #41 com a leitura de filial a mais; #34 justificado |
| eapp-17 | baixa | O PLAN não citava o conferidor nem o catálogo de formas, que a ordem pede | §5 (conferidor); decisão 1 |
| eapp-18 | baixa | Outros parâmetros de URL carregam id de registro (`?ativo=`, `?item=`…) | decisão 7: a lista fechada `filial`, `ativo`, `ativos`, `duplicar`, `item`, `alvo`, `autor` |

## A lente "o recorte e as rotas" (15)

| Id | Severidade | O achado | Onde ficou no PLAN |
|---|---|---|---|
| rr-1 | **crítica (mantida)** | **A fonte do relatório com `filialId` nulo (o Consolidado) lê sem empresa.** Ao vivo, `/relatorios/geral` soma A+B. O snapshot de A seria gravado com dado de B, e a policy o abriria a membros só de A. É a única lacuna que deixaria uma empresa ver dado de outra. Seis leituras levam dado de B à saída; três só cruzam por id | §2.6, a tabela da fonte do relatório, com as duas provas; commit 6 |
| rr-2 | alta (mantida) | **O recorte por lista não é igual ao universal.** `intersectar` só devolve `todas` com o universal, então a tela da WAP mudaria: chips marcados, o texto do painel, o `consolidado` de `/itens`, o selo. O cético apontou a armadilha: devolver `todas` sem a igualdade voltaria a misturar | decisão 6, o recorte da empresa (a vista da tela separada do filtro da consulta); §2.5; trava 10 |
| rr-3 | alta → média | A fonte das unidades, e o fato errado da decisão 4 (`getOperador` lê só ids de filiais ativas) | §2.4 e decisão 4 (o mesmo que eapp-9) |
| rr-4 | alta (mantida) | O slug repetido entre empresas, na fila e nos conflitos | o mesmo que eapp-4 |
| rr-5 | alta (mantida) | **`generateMetadata` da ficha do ativo** lê o patrimônio sem empresa e o põe no `<title>`, fora da consulta de detalhe que a decisão 8 prova | §3, a regra da metadata; decisão 8 |
| rr-6 | alta → média | O seletor e o botão do aviso se contradizem | o mesmo que eapp-2 |
| rr-7 | alta (mantida) | **Os leitores de catálogo e de gestão** (itens, tipos, motivos, kits, colaboradores) não recebem empresa. Sem eles, as telas de `/admin` e o card de reposição misturam | §2.6, os catálogos; trava 8 |
| rr-8 | alta (mantida) | **A busca e as sugestões:** a paleta, o combobox, os recentes, as sugestões, o "Colar lista", as duplicatas do dia | §2.6, a busca; trava 8 |
| rr-9 | alta (mantida) | **O painel `/`:** as últimas movimentações e o catálogo do card de reposição | §2.6, o painel; §3, a linha `/` |
| rr-10 | alta (mantida) | **O gerado aberto:** os vizinhos e a "versão mais nova" do Consolidado atravessam para B | §2.6, o gerado aberto; §3 |
| rr-11 | média | `chaveDoEscopo` com o uuid apagaria todo rascunho e todo "visitado" da WAP no primeiro deploy. Faltava dizer como a prop chega | §2.4: a chave pelo **slug** (a WAP continua `'wap'`), por um provider; o `tsc` aponta as chamadas |
| rr-12 | média | Não havia regra para listas mistas na URL (`?ativos=`, `?filial=` com vários valores) | §3, a regra das listas na URL |
| rr-13 | média | `nomeDoItem`, o backup "tudo" tabela por tabela, e `listarAutoresDaAuditoria` | §2.4 e decisão 13 |
| rr-14 | baixa | `tipo` em vez de `alcance`; `listarFiliais(client?)` | §2.4 |
| rr-15 | baixa | `recorteDe(operador)` com operador nulo cai no universal; a `amostra` do `/dev` aparece sem rótulo ao lado da empresa | §2.4 (`recorteDaPorta()`, tipo não nulo); decisão 13 (o rótulo) |

## A lente "o banco e as travas" (12)

| Id | Severidade | O achado | Onde ficou no PLAN |
|---|---|---|---|
| bt-1 | alta → média | **O `create or replace view` troca as opções `WITH (…)` inteiras.** Sem repetir `security_invoker = true`, a view passaria a rodar como dona. O cético rebaixou: a convenção do repositório repete a cláusula, e a checagem 3 de `seguranca_catalogo.sql` reprova no CI antes de qualquer apply | decisão 11; §5 (`seguranca_catalogo`); §7 |
| bt-2 | alta → média | **O grant explícito no rollback estava invertido para o CI**, onde não há default ACL. O grant daria a `anon`/`authenticated` o que eles nunca tiveram, e a impressão do catálogo cairia | decisão 11: os grants condicionais, no padrão do `F69-desfaz.sql:73-81` |
| bt-3 | alta → média | **A régua dos índices não dizia o método.** Em tabela pequena, o planner já escolhe Sort sobre Seq Scan | §4.1, o método (volume, `analyze`, o nome do índice); decisão 9 |
| bt-4 | média | **`RPCS_POR_EMPRESA` tem 22 entradas, não 21,** entre elas `papel_na_empresa`, cuja única chamada some. A forma `LEITURA_PAPEL_ATUAL` e a chave dos mapas de `rpc.ts` ficavam órfãs | §5 (catraca, porta única); §2.2 |
| bt-5 | média | `RECRIACOES_AUTORIZADAS` cobre só funções: uma entrada com nome de view derruba a exaustividade. O que a F70 precisa é incluir as migrations em `DA_F38` | §5 (`migrations-f38`); a divergência com a Frente C, na ata |
| bt-6 | média | Os roteiros de rollback reaplicam até a `0230`. Com o `F70-desfaz` na frente, a comparação com a cadeia inteira cairia | decisão 17; §5 (os 13 roteiros e o `supabase/CLAUDE.md`) |
| bt-7 | média | A mutação da ordem: o trecho aparece duas vezes no corpo, e com o mesmo `created_at` o mutante seria equivalente | decisão 16 (o trecho com `limit 1`; a fixture em ordem contrária) |
| bt-8 | média | O índice antigo dá plano sem Sort e mascara a mutação. Não havia asserção para o Incremental Sort | §4.1; decisão 16 (o nome do índice) |
| bt-9 | baixa | "B não aparece" não mata a mutação do forjado: o mutante muda só a coluna `escolhida` | decisão 16 (exatamente uma escolhida, e é A) |
| bt-10 | baixa | O `diff-tipos` também compara colunas de relação | §5 (+1 coluna em três views) |
| bt-11 | baixa | O índice do import existe, mas a lista não o usa | §4.2 |
| bt-12 | baixa | O conferidor exige `stable`, e a matriz não tem tipo para "empresa opcional" | §5; decisão 1 |

## O que as lentes conferiram e não acharam problema

- **As 66 linhas da §2.3**, uma a uma: a chamada está na linha citada, "o que faz" bate com o código, e o destino segue a regra
  da ordem. As contagens fecham: 2+19+22+9+6+5+3 = 66; S 54, F 5, S/F 5, contexto 2.
- **O corpo da função do contexto (decisão 1).**
  - Um `p_empresa` forjado, aleatório ou nulo cai sempre na primeira alcançável.
  - A plataforma vê todas.
  - A membership desativada sai do conjunto.
  - A função nunca devolve empresa sem cargo.
  - Há no máximo uma linha com `escolhida`, e sempre uma quando há alcançável.
  - Sem alcançável, a função devolve zero linhas.
  - A ACL segue o padrão das definers.
- **O cookie (decisão 3).** Não decide autorização, `proxy.ts` não o lê, e os atributos estão escritos. `papelAtual` e
  `podeEscreverFilial` têm 0 consumidores.
- **A ordem das colunas dos 5 índices** casa com o `ORDER BY` real de cada lista. Os filtros de intervalo continuam compatíveis.
  O advisor `unindexed_foreign_keys` 38 → 36 confere.
- **A 7c.** `empresa_id` na view reprovaria; `filial_id` passa.
- **Os números de §5.** `EXCECOES_TS_F65` 13/16, `LEITORES_F67C` 10/12, `EMPRESA_ID_NO_APP` 14, a catraca 24 arquivos / 66
  chamadas, `k_secdef` 82 → 83, `diff-tipos` 121 funções, o teto do injetor 225.
- **A ordem do rollback.** O `F70-desfaz` antes do `F69B-1` não quebra o "imediatamente precedido" de
  `rollback-f69b.test.ts`.
- **A forma e o lock dos índices** (§4.3) estão certos.
- **O texto proposto para o registry** passa na lista de proibidos de `registry.test.ts`.

## O que as lentes declararam não ter coberto

- **Nada foi executado:** nem o Next 16 em runtime, nem a suíte, nem o CI, nem os roteiros SQL, nem o injetor, nem o
  conferidor. Toda afirmação sobre "cai" ou "passa" vem da leitura do código.
- **Nenhum banco foi lido.** O `prosrc` vivo, `relacl`, `reloptions`, EXPLAIN e advisor ficam para a run.
- **`v_colaboradores_textos` e `v_colaboradores_consolidacao`:** não foi conferido se particionam por empresa. A trava 8 as varre.
- **`loading.tsx` e `error.tsx`** das rotas dinâmicas não foram lidos em detalhe.
- **As consultas internas** de `queries/ativos.ts`, `queries/movimentacoes.ts` e do histórico de itens foram lidas só nos pontos
  de entrada das páginas.
- **O custo de escrita dos índices novos** não foi medido.

## Conferências feitas depois da revisão, antes de aplicar

Todas na árvore de trabalho, no mesmo SHA:
- **`RPCS_POR_EMPRESA`** tem 22 entradas, e `papel_na_empresa` está entre elas (bt-4).
- **`v_pendencias`** (`0060`) junta `filiais` por `a.filial_id` e não expõe a coluna. `v_pendencias_item` expõe `pi.filial_id`.
  `v_fila_pendencias` (`0052`) é a união das duas. Todas as linhas têm filial.
- **`v_conflitos_filiais` e `v_conflitos_filiais_grupos`** (`0191`) têm a coluna `empresa`, calculada por `empresa_da_filial`.
- **`chaveDoEscopo`** tem 8 módulos importadores fora de teste, e `generateMetadata` de registro existe só em `ativos/[id]`.
- **As oito tabelas do acervo** têm `empresa_id`, então o backup "tudo" não precisa de lote de ids.
- **O número de leituras diretas:** 260 ocorrências literais de `.from('<nome>')` em 50 arquivos fora de teste.
- **As linhas citadas** em §2.6 foram conferidas pela definição de cada função.
- **A citação do `PLAN-F66.md` §3.2** foi corrigida: quatro das cinco listas saíram sem Sort, e a quinta ficou em Incremental
  Sort, porque o candidato de lá não tinha `id desc`.
