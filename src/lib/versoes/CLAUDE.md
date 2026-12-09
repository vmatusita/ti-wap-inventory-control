# CLAUDE.md — src/lib/versoes/

Carrega quando você lê/edita algo aqui. A receita completa da regra 8 (bump + entrada +
tag) já está na raiz — é citada demais no código para tirar de lá. Aqui só o detalhe de
implementação de QUEM aplica a regra.

## `registry.ts` — a fonte única

`VERSOES[0]` **é** a versão no ar — não existe outro lugar que declare a versão atual. Ao
acrescentar uma entrada: `versao`, `data` (a do cabeçalho no `CHANGELOG.md`, não a de hoje),
`fase` (só quando a entrega for uma fase `F*`), `titulo` e de **2 a 6** `mudancas` em
**linguagem de operador** — rótulo real da tela, efeito antes da causa, zero vocabulário de
desenvolvedor. Não é estilo: é regra que falha build/teste.

## Os testes que travam

- `registry.test.ts` — recusa se `VERSOES[0].versao` divergir do `version` do `package.json`,
  ou se alguma `mudanca` tiver cheiro de vocabulário de dev (a lista de termos proibidos está
  no próprio teste — se um termo novo escapar, ele entra lá, não vira exceção pontual).
- `cobertura-changelog.test.ts` — lê o `CHANGELOG.md` de verdade e derruba `npm run test` se
  uma entrada nova do changelog ficar sem versão correspondente na MESMA data. É o que torna a
  regra 8 independente de alguém lembrar dela.
- `registry.test.ts` também trava a **linguagem neutra** (F71 · decisão 4): nenhuma entrada ACIMA da `1.82.0` nomeia
  cliente — a sigla da empresa (o padrão de `sem-sigla.test.ts`, que casa até `WAP0001234`), Matriz, Linhares,
  Stefanini, Fresnomaq, São José dos Pinhais. Cada empresa lê a mesma lista: a entrada não carrega o nome de outra. O
  histórico até a `1.82.0` fica como está.

## Quem vê cada versão (F71, decisão 09/12-5 do Johnny)

- A plataforma (o suporte do sistema) vê a lista inteira, sem perguntar ao banco (`eDev(papel)` na página).
- Os demais perguntam `versoes_visiveis_desde(p_empresa)` (migration `0248`, `security definer`, guarda
  `papel_na_empresa` → 42501): a empresa de ORIGEM (a mais antiga) recebe `NULL` e vê tudo; as outras, o dia em que
  foram criadas (fuso de São Paulo), e veem as entradas com `data` maior ou igual a ele.
- `visiveis.ts` (puro, testado) é o filtro e o dono das frases da tela — a do topo ("A lista começa em…") e as do
  estado vazio; a ajuda (`versoes-do-sistema.ts`) as importa daqui. `src/lib/queries/versoes.ts` lê a data e FALHA
  FECHADO (lança: nunca "tudo" nem "nada" calado). Nunca filtrar pelo `created_at` cru no app: a regra da origem
  mora no banco.

## `tipos.ts`

Módulo PURO — só o tipo que servidor e cliente compartilham (a página `/versoes`, o badge de
versão no rodapé da sidebar). Não importe nada de Supabase/Node aqui: qualquer import assim
faria o bundle do cliente crescer ou o build de Client Component falhar.

## Peça relacionada fora daqui

O badge de versão do rodapé da sidebar e a página `/versoes` (que existe SEM item próprio na
sidebar — é alcançada só pelo badge) são governados por `src/components/layout/CLAUDE.md`, não
por este arquivo.
