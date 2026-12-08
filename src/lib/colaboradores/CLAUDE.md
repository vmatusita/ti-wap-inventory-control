# CLAUDE.md — src/lib/colaboradores/

Carrega quando você lê/edita algo aqui. Área pequena (F37, deduplicação de nome) mas com
peças espalhadas por três pastas diferentes — o mapa abaixo é para achá-las.

## `chave.ts` — o espelho que tem de bater com o SQL

Espelho **EXATO** de `public.colaborador_chave` (migration `0112`, `language sql immutable
strict`, e **não** `security definer` — a ficha de segurança a trata como exceção do
universo por isso). `chave-sql.test.ts` é a guarda TS↔SQL: qualquer mudança na expressão do
banco sem a mesma mudança aqui (ou vice-versa) derruba o teste. Não "ajuste o teste" — ajuste
o lado que ficou desatualizado.

## Onde esta peça aparece fora daqui

Cadastro de colaborador nasce **inline**, no meio de outros fluxos — não tem tela própria de
criação:

- `src/components/movimentacoes/nova/campo-colaborador.tsx` — o campo com busca + criação
  inline, usado no wizard de movimentação, na contrapartida E no `lançar-item-dialog` (F37).
  Um só componente, três pontos de uso — não duplique.
- `src/components/admin/com-esta-pessoa-linha.tsx` — expande a LINHA de `admin/colaboradores`
  com o bloco reusável "Com esta pessoa" (saldo por colaborador), sem precisar de rota nova
  (F38 §C.2). O bloco em si (`src/components/itens/com-esta-pessoa.tsx`) é alimentado pela FUNÇÃO
  `rel_saldo_colaborador(p_colaborador)` (0118 — não é view; corrigido na v1.71.2).
- `src/components/movimentacoes/nova/com-esta-pessoa-devolucao.tsx` — o TERCEIRO ponto de uso
  do mesmo bloco reusável, ao lado do checklist de devolução (F38). Mesma regra do
  `campo-colaborador.tsx` acima: é instância do bloco `itens/com-esta-pessoa.tsx`, não uma
  cópia — não reescreva a lógica de saldo aqui se ela mudar lá.

Cadastro de pessoa **não é matéria de filial** — `filial_id` é atributo, não escopo de escrita
(ver regra de acesso na raiz e `docs/ARQUITETURA.md` §4.1): `exigirEscritaEm` não entra nesse
caminho, só `exigirPapel(…, 'operador')`.

**A empresa do cadastro (F67C, o fim do default).** A linha nasce com a empresa DITA, nunca por omissão: o colaborador
criado DENTRO de uma movimentação (`criarColaboradorInline`) nasce na empresa da FILIAL dela (`empresaDaFilial` do
`filial_id` do campo — com a filial na B, a FK composta da movimentação recusaria um colaborador da WAP); sem filial (o
lote de várias filiais, o cadastro sem filial), na da SESSÃO (F70: `aut.empresaId`, a escolhida que a guarda leu — e o formulário
leva `empresaDoRender`, conferida com `conferirEmpresaDoRender` antes de gravar); a consolidação, na da filial de cada grupo
(e só a da escolhida). A busca do homônimo (`nome_chave`) recorta pela MESMA empresa, pelo helper `daEmpresa` — a chave é
única POR EMPRESA desde a F65. Desde a F70B (`0240`) as views são POR EMPRESA: `v_colaboradores_textos` (a fila) lê da função `security invoker` `textos_de_colaboradores_por_empresa()`, que agrupa por (empresa da FILIAL do texto, `nome_chave`) e casa o cadastro por `(c.empresa_id, c.nome_chave)` — o mesmo nome em duas empresas são DOIS grupos, cada um com a filial da própria empresa (a regra 7c proíbe `empresa_id` em view do acervo, por isso a partição mora na função). A view tem as MESMAS sete colunas de antes; para uma empresa o resultado é o de antes. O resumo vem de `v_colaboradores_consolidacao_por_filial`, que o app soma nas unidades da escolhida (`recortarPorUnidade`, família `unidades`); `consolidarColaboradores` filtra pela escolhida. `v_colaboradores_consolidacao` (a antiga, sem partição) fica só para o app velho durante a janela e vai ao backlog. Prova: `supabase/tests/colaboradores_por_empresa.sql` (K0–K6) e a mutação `f70b-textos-de-colaboradores-sem-particao`.

## `uso.ts` — o selo "Sem uso" (v1.71.2)

O texto do porquê ("nunca usado" / "N registros, todos estornados") e o filtro "Uso" da tabela de
`admin/colaboradores`. Módulo PURO: os números vêm prontos de `colaboradores_uso_efetivo()` (0180) —
a REGRA mora no banco, não aqui. O estorno e o formulário abandonado não tocam o cadastro (provado em
`supabase/tests/colaborador_estorno.sql`); o selo só informa, nada muda sozinho.

⚠ **A regra casa o histórico em texto pela CHAVE do nome do cadastro** (o mesmo contrato da `0112`
e de `v_colaboradores_textos`): renomear o cadastro para outra chave desliga dele o histórico em
texto e o detentor da carga — em todas as leituras, e também no selo. Achado da revisão
adversarial da v1.71.2, registrado na ata; não é regra nova.
