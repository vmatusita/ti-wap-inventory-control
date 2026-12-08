# CLAUDE.md — src/components/relatorios/

Carrega quando você lê/edita algo aqui.

## Referência visual do relatório

`mockups/dashboard-relatorio.html` (na raiz do repo) é a referência de layout/estilo: tema
claro, acento amarelo WAP `#eda100` sobre header escuro `#111110`, azul `#2a78d6` como 2ª
série, KPI tiles, barras com rótulo de valor. Fonte do sistema; nada de fonte externa. Abra o
arquivo para conferir cor/espaçamento exatos antes de ajustar qualquer tela desta pasta — não
adivinhe pela descrição acima.

## A porta pública também renderiza daqui (F68B)

O relatório ao vivo de quem entra por senha (`src/app/r/[empresa]/relatorios/(sessao)/[filial]/page.tsx`) usa os MESMOS
componentes do operador. O que é dele:

- **`CorpoRelatorio`** roda com `ehOperador={false}`, `semPessoas` e `aoVivo`: sem pendências, sem link para a ficha, sem
  indicador clicável, e as colunas de pessoa nulas (a fonte da porta não as lê).
- **`FilialTabs`** recebe a prop `base` — o prefixo da rota: `/relatorios` no operador (padrão), `caminhoDaPorta(<empresa>)`
  na porta. A página mapeia as filiais para `{ slug, nome }`: **id interno de filial nunca vai ao navegador** (é Client Component).
- **`ViewerAutoRefresh`** (60 s; pausa em aba oculta; um refresh ao voltar; coalesce pelo `isPending`) vive só em `/r/**`; o
  teste de interação é `viewer-auto-refresh.dom.test.tsx`. Cada aba aberta refaz as leituras por minuto — não mexa no intervalo
  sem remedir o custo.
- **`LembrarRelatorioVisitado`** só grava a filial (`slug`); a empresa entra na LEITURA: o item "Ao vivo" do `ViewerNav` monta o
  endereço com `lerHrefAoVivo(<empresa>)` → `caminhoDaPorta`, e um valor inválido ou hostil cai no Consolidado da mesma empresa.

**O que não pode:** componente `'use client'` desta pasta importar algo de `src/lib/queries/**` (a porta não alcança
`queries/**`; o dado chega por prop, de um Server Component) ou montar `href` fora de `/r/…` quando renderizado na porta.
`confinamento-viewer.test.ts` confere o fecho de `/r/**` e a página; só `realtime-refresh` e `gerar-relatorio-dialog` ficam de
fora dele (são do operador).

## O amarelo dos gráficos é DADO, não marca (F70B)

A cor da empresa (`--marca-acento`) veste só a moldura (o topo e o cabeçalho da porta). **Os gráficos ficam no amarelo da casa**:
`--chart-2: var(--brand-amarelo)` é a série "Saídas" (`barras-divergentes`, `grafico-mov-serie`, `corpo-relatorio`,
`corpo-relatorio-v2`), e o sentido de uma série não pode mudar de uma empresa para outra. Também ficam no `brand-amarelo` as abas e
os chips deste diretório (`filial-tabs`, `chips-ancora`), o cartão de observação e o botão "Gerar relatório": são CONTEÚDO, que
acompanha o tema. Nada aqui consome `marca-acento`; `src/lib/identidade/moldura.test.ts` reprova se consumir. O texto "posse da
<sigla>" dos KPIs e das legendas (`kpi-tiles.tsx`, `legendas.ts`) recebe a sigla por prop (a escolhida no app, a do endereço na
porta) — nunca literal. A dívida de contraste do amarelo da casa sobre o fundo claro (2,17:1 contra 3:1) está no backlog da F70B.
