import { MANUTENCAO_ALERTA_DIAS } from '@/lib/relatorios/manutencao-alerta'
import { MAX_SEMANAS_SERIE_ESTADO } from '@/lib/relatorios/serie-estado'
import type { PaginaAjuda } from '@/lib/ajuda/tipos'

export const relatorioAoVivo: PaginaAjuda = {
  slug: 'relatorio-ao-vivo',
  titulo: 'Ler o relatório ao vivo',
  resumo: 'O que cada grupo, KPI e cor querem dizer.',
  categoria: 'consultar',
  termos: [
    'relatorio',
    'kpi',
    'grafico',
    'delta',
    'filial',
    'consolidado',
    'imprimir',
    'impressao',
    'periodo',
    'semana',
    'papel',
    'como ler',
  ],
  legado: ['relatorios'],
  blocos: [
    {
      tipo: 'paragrafo',
      texto:
        'O relatório AO VIVO (por filial ou consolidado "geral") reflete o banco no instante em que você abre — inclusive em tempo real. Ao abrir sem escolher período, ele já vem na semana atual: do domingo desta semana até HOJE, nunca até o sábado que ainda não chegou. Numa quarta-feira, por exemplo, o subtítulo mostra o domingo e a própria quarta — não faltam dias, eles só não aconteceram ainda. Os demais períodos continuam disponíveis nos botões.',
    },
    {
      tipo: 'paragrafo',
      texto:
        'O relatório também traz uma seção própria com as movimentações de itens por quantidade do período (item, quantidade, tipo, filial, pessoa/chamado, data), separada das tabelas de ativos.',
    },
    { tipo: 'titulo', id: 'relvivo-periodo', texto: 'Escolher a filial e o período' },
    {
      tipo: 'lista',
      itens: [
        'Filial: a fileira de abas logo abaixo do título tem uma aba por filial ativa mais "Consolidado" (o endereço /relatorios/geral). Trocar de aba preserva o período escolhido.',
        'Se o seu cargo é Operador, o menu Relatórios abre direto na aba da sua filial (a primeira em ordem alfabética, quando você trabalha em mais de uma). Administrador, Desenvolvedor e Consulta abrem no Consolidado. As abas continuam todas ali, a um clique.',
        'Período: os botões "Esta semana" (como a tela abre), "Semana passada", "Últimos 30 dias", "Este ano" e "Tudo". Para uma faixa qualquer, use "Personalizado", preencha "De" e "Até" e clique em "Aplicar período".',
        '"Esta semana" conta de domingo até hoje; "Semana passada" é a semana inteira que fechou, de domingo a sábado. Atenção: a janela do relatório congelado é outra — o diálogo "Gerar relatório" trabalha de segunda a sexta, que é o recorte do e-mail semanal. As duas convivem de propósito.',
        'A filial e o período ficam no endereço da página: o link que você copiar abre exatamente o mesmo recorte para quem receber — inclusive para quem entra pela senha de acesso.',
        'Para o operador, o selo "ao vivo" no cabeçalho vira "atualizado agora" quando algum registro muda enquanto você lê. Quem entra pela senha de acesso vê no lugar dele o botão "Atualizar", e a tela também se atualiza sozinha a cada 60 segundos. Ao lado dos dois, um texto fixo diz "atualizado às HH:mm" (no fuso de São Paulo) — não precisa passar o mouse para saber a hora, e ele sai também na impressão.',
      ],
    },
    { tipo: 'titulo', id: 'relvivo-estrutura', texto: 'A ordem das seções' },
    {
      tipo: 'paragrafo',
      texto:
        'O relatório é longo, então uma barra de atalhos acompanha a rolagem no topo com os saltos "Principais", "Acessórios", "Componentes", "Saídas", "Entradas", "Transferências" (quando houver), "Itens" (quando houver), "Resumo", "Observações" (quando o relatório tem texto da semana) e "Como ler". No celular, os grupos "Acessórios" e "Componentes" nascem fechados — clicar no atalho abre o grupo junto com o salto. Cada atalho também mostra quanto tem naquela seção (por exemplo, "Saídas · 19"), e o atalho da seção que está na tela se destaca sozinho enquanto você rola — sem precisar clicar para saber onde está. De cima para baixo, a ordem é sempre esta:',
    },
    {
      tipo: 'lista',
      itens: [
        'Os sete indicadores do topo: "Total de ativos", "Em uso", "Em estoque", "Reservados", "Em triagem", "Em manutenção" e "Reserva técnica" (os defasados, que continuam em posse da empresa).',
        'O card "Acervo por situação" — uma barra só com a composição do acervo inteiro por situação: o mesmo total dos indicadores acima, visto em proporção.',
        'O card "Movimentações" — saídas × devoluções ao longo do período.',
        `O grupo "Equipamentos principais" (notebooks, desktops, monitores, celulares e tablets), com os tiles "Guardados", "Reservados", "Em manutenção" e "Emprestados" e os cards "Estoque no último dia", "Evolução do estoque" (só aparece quando o período reúne semanas fechadas suficientes — no preset "Esta semana" ele ainda não dá para desenhar; em períodos longos, como "Este ano", ele mostra as últimas ${MAX_SEMANAS_SERIE_ESTADO} semanas, não o período inteiro, e o selo do card declara essa janela menor), "Disponíveis por modelo", "Reservados" (o total de reservados no subtítulo e a lista separada por categoria, na mesma ordem do "Disponíveis por modelo", cada categoria com o seu total; com duas categorias ou mais, os chips do topo do card resumem quantos há em cada uma — o relatório gerado antes disso continua abrindo com o total e a lista numa coluna só), "Saídas por motivo", "Devoluções por motivo" e "Em manutenção, caso a caso" (o subtítulo já resume o risco: quantos casos, quantos estão parados há ${MANUTENCAO_ALERTA_DIAS}+ dias e quantos encerraram no período).`,
        'Os grupos "Acessórios e periféricos" e "Componentes", cada um com "Saldo por item" e "Movimentação por item".',
        'A seção "Pendências" — só para o operador logado; quem entra pela senha de acesso nunca a vê.',
        'As tabelas detalhadas do período: "Saídas", "Entradas", "Transferências" (no relatório consolidado, com um resumo "filial de origem → filial de destino" acima da tabela) e "Movimentações de itens".',
        'O card "Resumo do período" (no formato do e-mail semanal), a "Observações da semana" quando o relatório congelado tem texto, e a seção recolhível "Como ler este relatório".',
        // F34/A — o bloco "Em estoque (N)" saiu do texto copiado (revogação
        // parcial da REL-08). A lista de disponíveis por modelo continua na
        // tela, no card ao lado — mas não é mais duplicada no texto.
        'O botão "Copiar texto" do card "Resumo do período" copia o texto inteiro pronto para colar: a linha dos sete indicadores, as saídas e as devoluções por filial e motivo. A lista de modelos disponíveis não entra no texto — ela vive no card "Disponíveis por modelo", logo acima.',
      ],
    },
    { tipo: 'titulo', id: 'relvivo-filtros', texto: 'Filtrar e buscar nas tabelas' },
    {
      tipo: 'nota',
      texto:
        'Os filtros das tabelas do relatório (Saídas, Entradas e movimentações de itens) viajam no link, como o período já fazia: atualizar a página não perde o filtro, voltar/avançar do navegador funciona e quem receber o endereço abre exatamente o mesmo recorte. Cada tabela tem os seus, sem uma atrapalhar a outra, e "Limpar" tira só os daquela tabela. Vale igual para quem entra pela senha de acesso.',
    },
    {
      tipo: 'nota',
      texto:
        'Cada tabela detalhada (Saídas, Entradas, Transferências e movimentações de itens) tem um campo de busca livre: digite qualquer texto — patrimônio (mesmo fora do formato, como "wap 1234" para wap0001234), modelo, categoria, motivo, chamado, colaborador/setor, item ou observação — e a tabela filtra as linhas na hora, somando aos filtros ativos. A busca também viaja no link. A contagem "X exibida(s)" continua mostrando quantas linhas sobraram.',
    },
    {
      tipo: 'nota',
      texto:
        'O cabeçalho de cada tabela mostra dois números: "{título} — N no período" é o total do recorte e "M exibida(s)" é o que sobrou depois do filtro daquela tabela. Se os dois divergirem e você não esperava isso, é filtro interno ligado — clique em "Limpar" na barra da própria tabela.',
    },
    { tipo: 'titulo', id: 'relvivo-cores', texto: 'O que as cores e as marcas significam' },
    {
      tipo: 'nota',
      texto:
        'Cada situação do ativo tem uma cor fixa, e ela se repete em todo o relatório: a faixa fina no topo de cada indicador, os segmentos dos gráficos empilhados, a barra "Acervo por situação" e o pontinho ao lado de cada verbete de status em "Como ler este relatório" — a mesma cor em todo lugar, para o olho aprender uma vez só. "Total de ativos" fica sem essa faixa de propósito: ele é a soma das situações, não uma situação. Nos gráficos de barra, cada marca colada na vizinha ganha uma fresta fina na cor do fundo do card, só para separar visualmente uma da outra mesmo quando as cores são parecidas.',
    },
    {
      tipo: 'nota',
      texto:
        'Para o operador logado, o patrimônio nas tabelas e nos cards de manutenção é um link direto para a ficha do ativo; e no relatório ao vivo os KPI tiles levam à lista de ativos já filtrada por aquele status (e pela filial do relatório, quando não é o consolidado). Quem entra pela senha de acesso vê os mesmos números, mas sem esses atalhos — a visualização não sai das telas de relatório.',
    },
    {
      tipo: 'nota',
      texto:
        'Ainda para o operador, dois gráficos também são atalho: clicar numa barra de "Saídas por motivo" ou "Devoluções por motivo" filtra a tabela correspondente, mais abaixo, por aquele motivo e rola a tela até ela; clicar num segmento do card "Estoque no último dia" abre a lista de ativos já filtrada por aquela situação E aquela categoria. As duas coisas só existem no relatório AO VIVO, para quem está logado — o mesmo regime dos KPI tiles — e cada gráfico clicável traz uma nota fixa avisando que dá para clicar. No relatório congelado e para quem entra pela senha de acesso, nenhum gráfico é clicável.',
    },
    {
      tipo: 'nota',
      texto:
        'Já clicar numa entrada da legenda de um gráfico de barras (por exemplo "Saídas" ou "Devoluções", no card "Movimentações") atenua a outra série na tela, para comparar uma de cada vez — clicar de novo restaura as duas. Isso é diferente dos cliques acima: vale para todo mundo, inclusive quem entra pela senha de acesso e no relatório congelado, porque é só um efeito da tela. A impressão sempre sai com as duas séries cheias, não importa o que estava atenuado quando você mandou imprimir.',
    },
    {
      tipo: 'nota',
      texto:
        'Cada KPI mostra o Δ (variação) frente ao período anterior com uma seta. A cor tem sentido: subir é bom (verde) em "Em estoque"/"Guardados"; subir é ruim (vermelho) em "Em manutenção" e "Em triagem"; nos demais a variação é neutra (cinza). A seta permanece sempre — a cor é só um reforço. Passe o mouse (ou dê Tab até o Δ) para ver de onde veio a conta: "Anterior: N (janela) → atual: M". O período anterior tem a MESMA duração do que está na tela e termina na véspera dele.',
    },
    {
      tipo: 'nota',
      texto:
        'Ao lado do título de cada card, um selo diz que tipo de número ele traz: cinza "foto de dd/MM" é um retrato do estoque naquele dia (os indicadores do topo, o "Estoque no último dia"); azul "dd/MM – dd/MM" é o que aconteceu ao longo do intervalo (as saídas, as devoluções, a "Evolução do estoque"). Os dois nunca se misturam — somar um card de foto com um de período é o erro de leitura mais comum num relatório de estoque, e o selo existe para evitar essa confusão.',
    },
    {
      tipo: 'nota',
      texto:
        'Movimentações que foram estornadas aparecem sinalizadas nas tabelas do período: a linha fica esmaecida e ganha a marca "estornada" (com a data no toque/passar o mouse), inclusive na impressão. O lançamento de estorno e o lançamento estornado ficam ambos marcados. Isso NÃO altera nenhuma contagem do relatório.',
    },
    {
      tipo: 'nota',
      texto:
        `Um caso de manutenção parado há ${MANUTENCAO_ALERTA_DIAS} dias ou mais (ainda em aberto) sobe de tom: o "há N dias" passa de âmbar para vermelho, para o operador e para o visualizador. Para o operador, a seção "Pendências" DESTE relatório ganha também um chip "Manutenção parada (${MANUTENCAO_ALERTA_DIAS}+ dias)" com a contagem — ele vive aqui, no relatório, e não na página Pendências.`,
    },
    {
      tipo: 'nota',
      texto:
        'No celular, onde a tabela precisa esconder colunas, cada linha tem uma setinha (chevron) que abre os campos ocultos — Observação, Termo, Colaborador, Chamado, Modelo — como pares rótulo:valor. No computador e na impressão nada muda: as colunas já cabem.',
    },
    {
      tipo: 'nota',
      texto:
        'Essas explicações também aparecem DENTRO do próprio relatório, em legendas curtas ao lado de cada elemento (o Δ dos KPIs, a linha estornada, as quatro cores dos badges de manutenção, a pílula "Troca" das Entradas) e numa seção recolhível "Como ler este relatório" no fim, com o glossário dos termos e a nota "Guardados = Em estoque". É a mesma informação desta documentação, visível também para quem entra só pela senha de acesso — que não abre estas páginas.',
    },
    { tipo: 'titulo', id: 'relvivo-imprimir', texto: 'Imprimir o relatório' },
    {
      tipo: 'passos',
      titulo: 'Imprimir o relatório em papel ou em PDF',
      itens: [
        'Ajuste antes o que quer levar: a filial (aba), o período e os filtros de cada tabela. O papel sai exatamente com o recorte que está na tela.',
        'Clique em "Imprimir", no canto direito do cabeçalho. Ele abre a janela de impressão do navegador — de onde também se escolhe "Salvar como PDF", se a ideia é anexar num e-mail.',
        'Confira a prévia: os cards saem em coluna única, um card nunca é cortado ao meio, cada grupo começa numa página nova e os grupos que ficam recolhidos no celular saem abertos. Os controles de tela (botões, abas, barra de atalhos, filtros) não vão para o papel.',
        'As tabelas saem COMPLETAS no papel, com as colunas que a tela esconde quando a janela é estreita: Marca/Modelo, Colaborador/Setor, Chamado, Termo e Observação. Para caber em A4 retrato, a letra encolhe e os textos longos quebram em mais de uma linha — o cabeçalho da tabela se repete a cada página nova.',
      ],
    },
    {
      tipo: 'nota',
      texto:
        'A impressão sai SEMPRE clara, mesmo com o tema escuro ligado — você não precisa voltar para o tema Claro antes de imprimir, nem o papel sai com fundo preto. As marcas de linha estornada continuam visíveis no papel. O botão "Imprimir" existe tanto no relatório ao vivo quanto no relatório congelado; nas demais telas, imprimir pelo próprio navegador (Ctrl+P) também sai claro.',
    },
    {
      tipo: 'nota',
      texto:
        'Você não precisa abrir os detalhes de cada linha (a setinha ▾ do celular) antes de imprimir: no papel esses campos já saem como colunas de verdade, e a linha de detalhe do celular é omitida justamente para não repetir a mesma informação duas vezes. Se quiser mais folga para os textos longos, escolha "Paisagem" na própria janela de impressão do navegador.',
    },
    {
      tipo: 'links',
      itens: [
        { slug: 'relatorios-gerados', texto: 'Congelar este relatório numa versão' },
        { slug: 'usuarios-e-senhas', texto: 'Entregar o relatório a quem não é operador' },
        { slug: 'status-do-ativo' },
        { slug: 'itens-por-quantidade', texto: 'O que são total, em estoque, reservado e falta' },
      ],
    },
  ],
}
