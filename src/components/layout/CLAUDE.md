# CLAUDE.md — src/components/layout/

Carrega quando você lê/edita algo aqui. Chrome do app: sidebar, header, o badge de versão.

## `credito-autor.tsx` — crédito de autoria em TRÊS pontos, e SÓ três

O crédito de autoria (F35) aparece em exatamente três lugares do sistema — não adicione um
quarto nem remova um dos três sem decisão do Johnny registrada em `docs/DECISOES.md`.
`credito-autor.test.ts` é a lista; se você achar um lugar "óbvio" que falta o crédito, é sinal
de discutir antes de mexer, não de já adicionar.

## `sidebar-lateral.tsx` / `sidebar-colapso.tsx` / `sidebar-preferencia.ts`

A sidebar que recolhe (F30 · UXG-13) — estado de colapso persistido por preferência do
usuário. `rodape-sidebar.tsx` é o badge de versão (desktop + `Sheet` no mobile), que lê
`src/lib/versoes/registry.ts`. O badge é o mesmo para toda empresa (a versão no ar); a LISTA de `/versoes` é por
empresa desde a F71 (`src/lib/versoes/CLAUDE.md`).

## `sidebar-nav.tsx` — rotas do grupo `(app)`

A página `/versoes` (histórico de versões) é alcançável **só pelo badge do rodapé**, de
propósito: **não tem item na sidebar**. Se alguém pedir para "adicionar Versões ao menu",
confirme antes — é uma omissão deliberada (F35), não um esquecimento. Toda rota nova do grupo
`(app)` precisa entrar aqui NO MESMO commit que a cria (junto com `paleta-comandos.tsx` e
`src/lib/ajuda/conteudo/mapa-das-telas.ts` — `docs/ARQUITETURA.md` §10 tem a lista completa dos
lugares que uma rota nova toca).

## A empresa da sessão no cromo (F70)

- `seletor-empresa.tsx` — o campo "Empresa" (topo no desktop, linha do menu no celular). **Só aparece com 2 ou mais empresas
  alcançáveis**; com uma, não desenha nada (nem o rótulo). A troca chama a action `escolherEmpresa` (`src/lib/actions/empresa.ts`),
  que confere no banco antes de gravar o cookie; o seletor nunca decide nada sozinho. Só a instância do TOPO anuncia "Empresa
  trocada para <nome>" (a do menu só existe com a gaveta aberta e duplicaria o aviso).
- `escopo-do-navegador.tsx` — o provider com o slug da escolhida, montado pelo layout de `(app)`. Toda chave de
  `localStorage`/`sessionStorage` e todo canal de tempo real da área logada sai de `useEscopoDoNavegador()`; o hook LANÇA sem
  provider, de propósito (um default `wap` gravaria o rascunho de uma empresa na chave de outra). Componente que um teste de DOM
  renderiza com essas chaves precisa do provider em volta. Ele também ANUNCIA o slug às outras abas (`BroadcastChannel`
  `empresa-da-sessao`, só o slug): a aba que ouve outra empresa mostra "A empresa mudou em outra aba" com **Recarregar** — o
  layout não se redesenha na navegação suave, e o cookie é do navegador inteiro (revisão adversarial da F70, achado 7).
- `registro-de-outra-empresa.tsx` — o aviso "Este registro é da <empresa>." com "Abrir na <empresa>". Recebe SÓ o id e o nome das
  empresas (do contexto) e a rota: nenhum campo do registro chega aqui (`src/lib/empresa/ficha.test.ts`).
- `falha-ao-conferir.tsx` — o painel quando o banco não respondeu qual é a empresa da sessão: "Tentar de novo", sem deslogar.

## A cara da empresa no cromo (F70B)

A marca é da EMPRESA ESCOLHIDA e chega por PROP; o cromo nunca lê o contexto.

- **`marca.tsx`** recebe `sigla` e `label` por prop (sem prop, o padrão da instância de `identidade/sistema.ts`: é o que as telas
  sem sessão mostram até a F73B, decisões 08/12-4 e 11/12-1). O chip pinta com `bg-marca-acento` + `text-marca-acento-texto`. O rótulo
  ("Estoque TI") é do produto. O `(app)/layout.tsx` passa a sigla do `contextoDoApp()` ao `AppHeader`; a porta, a do endereço.
- **`marca-da-empresa.tsx`** — Server Component, o ÚNICO que escreve os tokens da moldura: um `<style>` com
  `:root{--marca-acento:#rrggbb;--marca-acento-texto:#rrggbb}`. O texto CSS sai SÓ de `derivarCoresDaMarca` (`src/lib/identidade/cor.ts`,
  que garante o contraste no hex final); **nunca interpole `cor_acento` do banco** — um hex cru, mesmo "válido", pode não passar o
  contraste, e um texto malformado seria injeção de CSS. Entra antes do cromo (sem pisca) no `(app)/layout.tsx` e em
  `src/app/r/[empresa]/layout.tsx`; as telas sem sessão não o renderizam e ficam no padrão do `globals.css`.
- **A moldura são seis arquivos e nove usos:** `marca`, `app-header` (o anel da marca e o CTA "Nova movimentação"), `user-menu` (o
  avatar e o anel), `progresso-navegacao` (a barra e o brilho), `viewer-header` e `viewer-nav` (os anéis da porta). Só eles consomem
  `--marca-acento`/`--marca-acento-texto`, e não usam mais `brand-amarelo`. Selos, âmbar de pendência (`--warning`), vermelho
  destrutivo, gráficos e o conteúdo (abas, cartões, ajuda) NÃO consomem a cor da empresa. `src/lib/identidade/moldura.test.ts` conta
  os usos e reprova um consumidor novo; uma classe de cor montada em runtime também reprova (Tailwind v4 varre literais).
- **O seletor no topo (desktop) tem 32 px** (`h-8`: a linha da busca; o CTA tem 28 px; 40 px quebraria o alinhamento). O alvo de toque
  do celular é a linha do menu, já com 40 px. Com uma empresa o seletor não desenha nada.
- **O crédito** continua nos TRÊS pontos e é do PRODUTO: igual em toda empresa (08/12-3), nunca por empresa.
