import { msgDominioNaoAceito, msgEmailForaDosDominios } from '@/lib/auth/dominios-texto'
import { PAPEL_ROTULO } from '@/lib/auth/papeis'
import { ACOES_ADMIN, ACAO_ROTULO } from '@/lib/auditoria'
import { MSG_DEV_NAO_SE_CONCEDE, MSG_SO_DEV_APAGA } from '@/lib/validators/admin'
import { verbetesCargo } from '@/lib/ajuda/derivacao'
import type { PaginaAjuda } from '@/lib/ajuda/tipos'

// A lista do que a aba de Auditoria registra NAO e digitada: vem do vocabulario
// fechado de `src/lib/auditoria.ts`, o mesmo que rotula cada linha da trilha na
// tela. Acao nova entra na documentacao no mesmo build (em minuscula porque aqui
// ela aparece no meio de uma frase, e nao como rotulo de coluna).
const ACOES_AUDITADAS = ACOES_ADMIN.map((a) => ACAO_ROTULO[a].toLowerCase()).join(', ')

// REGRA DE OURO (F71, decisao 12): a lista de dominios de e-mail e DA EMPRESA — a aba "Dominios" de
// Administracao › Usuarios a mostra — e a ajuda nunca a digita nem a importa: aponta para a aba. As duas
// mensagens da tela que carregam a lista vem das funcoes reais (`msgDominioNaoAceito`, `msgEmailForaDosDominios`,
// `src/lib/auth/dominios-texto.ts`), com reticencias no lugar da lista. O mesmo vale para os nomes dos CARGOS
// (`PAPEL_ROTULO` e a descricao de cada um, via `verbetesCargo`).

// Onde a lista mora — a mesma frase em todo lugar desta pagina que fala do dominio.
const ONDE_ESTA_A_LISTA = 'a lista está na aba "Domínios" de Administração › Usuários'

export const usuariosESenhas: PaginaAjuda = {
  slug: 'usuarios-e-senhas',
  titulo: 'Operadores e senhas de acesso',
  resumo: 'Convidar quem opera, definir cargo e filiais, e entregar (ou revogar) o acesso aos relatórios.',
  categoria: 'fazer',
  termos: [
    'convite',
    'convidar',
    'usuario',
    'operador',
    'senha de acesso',
    'revogar',
    'reativar',
    'visualizador',
    'compartilhar',
    'primeiro acesso',
    'nome',
    'sobrenome',
    'usuarios',
    'cargo',
    'cargos',
    'promover',
    'rebaixar',
    'desativar usuario',
    'desligar',
    'filiais de escrita',
    'auditoria',
    'desenvolvedor',
    'apagar conta',
    'excluir usuario',
    'trocar e-mail',
    'encerrar sessoes',
    'tirar da empresa',
    'dominios',
  ],
  legado: ['admin', 'acesso'],
  blocos: [
    {
      tipo: 'paragrafo',
      texto: `Há duas coisas diferentes aqui. Convidar uma PESSOA dá a ela uma conta no sistema, e só vale para e-mails com um dos finais aceitos pela sua empresa (${ONDE_ESTA_A_LISTA}) — no convite você escolhe o CARGO dela e, se for ${PAPEL_ROTULO.operador}, em quais filiais ela pode registrar. Criar uma SENHA DE ACESSO dá a alguém de fora da TI a possibilidade de abrir os relatórios, e nada mais.`,
    },
    {
      tipo: 'nota',
      texto: `Use o convite quando a pessoa é da equipe e vai USAR o sistema — registrando (cargos ${PAPEL_ROTULO.admin} e ${PAPEL_ROTULO.operador}) ou apenas consultando por dentro dele (cargo ${PAPEL_ROTULO.consulta}). Use a senha de acesso para quem é de fora da TI e só precisa acompanhar os números: ela abre os relatórios sem criar conta e é revogável uma a uma. Convidar não é mais "dar acesso a tudo": o cargo é que diz o que a pessoa faz, e você pode mudá-lo depois.`,
    },
    {
      tipo: 'lista',
      itens: [
        'Antes de convidar: tenha o e-mail corporativo da pessoa, decida o cargo dela (e as filiais, no caso do operador) e tenha um canal para entregar o link (WhatsApp, Teams, e-mail) — o sistema não envia nada sozinho.',
        'Antes de criar uma senha de acesso: saiba para quem ela vai, porque o rótulo da senha é o que identifica quem a usa na hora de revogar.',
      ],
    },

    { tipo: 'titulo', id: 'usuarios-cargos', texto: 'Escolher o cargo' },
    {
      tipo: 'paragrafo',
      texto:
        'Todos os cargos leem tudo da empresa — todas as filiais, as listas, as fichas, os saldos, os relatórios e esta documentação. A diferença está em registrar:',
    },
    { tipo: 'glossario', badge: 'neutro', itens: verbetesCargo() },
    {
      tipo: 'lista',
      itens: [
        `Na dúvida entre ${PAPEL_ROTULO.operador} e ${PAPEL_ROTULO.admin}, escolha ${PAPEL_ROTULO.operador}: é o cargo de quem trabalha no estoque todo dia. ${PAPEL_ROTULO.admin} é para quem também cuida do cadastro de apoio, das contas e do import — e o sistema funciona bem com poucos.`,
        `${PAPEL_ROTULO.consulta} é para quem acompanha por dentro do sistema sem mexer em nada: gestor da área, alguém em treinamento, auditoria interna. Ele não vê botão de registrar em tela nenhuma.`,
        `${PAPEL_ROTULO.operador} precisa de ao menos uma filial de escrita — a tela não deixa salvar sem nenhuma. Marque as filiais em que a pessoa realmente atua; nas outras ela continua vendo tudo, mas não registra.`,
        `${PAPEL_ROTULO.dev} é o cargo do suporte do sistema e não se concede a usuários da empresa: ele não aparece na lista de cargos. Nenhuma empresa gere as contas do suporte: elas não aparecem na lista de usuários — se uma linha dessas aparecer na lista de usuários (na passagem para o modelo novo), ela vem com o cargo ${PAPEL_ROTULO.dev} e as ações desligadas, com o aviso "Conta do suporte do sistema".`,
        `${PAPEL_ROTULO.admin} e ${PAPEL_ROTULO.consulta} não usam a lista de filiais: o primeiro escreve em todas, o último em nenhuma.`,
        'Cargo errado não é problema permanente: mudar leva um clique na tabela de usuários e vale no carregamento seguinte de tela da pessoa.',
      ],
    },

    { tipo: 'titulo', id: 'usuarios-convidar', texto: 'Convidar uma pessoa' },
    {
      tipo: 'passos',
      titulo: 'Convidar uma pessoa para o sistema',
      itens: [
        'Vá a Administração › Usuários. A tabela lista quem tem conta, com o nome, o e-mail, o cargo, as filiais de escrita e a situação (ativo ou desativado).',
        'Use "Convidar usuário". O diálogo se chama "Convidar operador" e avisa o que vai acontecer: gera um link de convite para você enviar à pessoa (sem e-mail automático), e o cargo escolhido ali vale a partir do primeiro acesso dela.',
        `Digite o "E-mail" da pessoa. Só são aceitos e-mails com um dos finais da sua empresa — ${ONDE_ESTA_A_LISTA}: fora deles o botão fica desligado e aparece a mensagem "${msgEmailForaDosDominios('…')}", com os finais da lista no lugar das reticências — não há como convidar um e-mail pessoal.`,
        `Escolha o "Cargo". Ao escolher ${PAPEL_ROTULO.operador}, aparece a lista "Filiais de escrita": marque as filiais em que a pessoa vai registrar. Sem nenhuma marcada o convite não é aceito, e a tela diz isso antes de você tentar.`,
        'Use "Gerar link" (o Enter no campo faz o mesmo). A tela troca para "Convite gerado — copie o link", com o endereço numa caixa e o botão "Copiar" ao lado (ele vira "Copiar" → "Copiado" quando dá certo).',
        'Cole o link no WhatsApp, no Teams ou no e-mail e mande para a pessoa. Depois use "Concluir" para fechar.',
      ],
    },
    {
      tipo: 'nota',
      texto:
        'O que acontece por trás: NENHUM e-mail é enviado pelo sistema — o link nasce na própria tela e a entrega é sua. Ele vale por tempo limitado; se expirar, é só gerar outro pelo mesmo caminho, quantas vezes precisar. Só o clique em ativar consome o link, então a prévia que o WhatsApp ou o Teams geram ao colar o endereço NÃO o invalida. A pessoa entra na tabela de Usuários assim que o link é gerado, já com o cargo e as filiais que você escolheu. Enquanto ela não ativar o acesso, a coluna "Nome" mostra o e-mail dela; é o primeiro acesso que troca isso pelo nome e sobrenome que ela informar.',
    },

    {
      tipo: 'titulo',
      id: 'usuarios-ativar',
      texto: 'O primeiro acesso de quem foi convidado',
    },
    {
      tipo: 'passos',
      titulo: 'Ativar o acesso e definir a senha',
      itens: [
        'A pessoa abre o link que você mandou. A tela mostra a marca, a frase de boas-vindas e um botão só: "Ativar meu acesso".',
        'Ao clicar, ela cai na tela "Complete seu cadastro de acesso", com quatro campos: "Nome", "Sobrenome", "Nova senha" (mínimo 8 caracteres) e "Confirmar senha".',
        'Nome e sobrenome são DOIS campos separados e são informados pela própria pessoa — quem convida digita só o e-mail. Abaixo do sobrenome a tela avisa: é esse nome que aparece nos registros e nos termos que ela gerar.',
        'O cargo e as filiais NÃO são escolhidos aqui: eles vêm do convite. Ninguém define o próprio cargo.',
        'Com "Concluir cadastro" a conta fica pronta e a pessoa já entra no sistema. Desse ponto em diante ela entra por /login com o e-mail e a senha que escolheu.',
        'Se o link já tiver sido usado ou tiver expirado, a tela diz que não foi possível ativar o acesso e oferece "Ir para o login" — gere outro convite para a mesma pessoa, pelo mesmo caminho.',
      ],
    },
    {
      tipo: 'nota',
      texto:
        'O nome e o sobrenome informados passam a identificar a pessoa em tudo que ela fizer: autor da movimentação na linha do tempo, autor da anotação, quem gerou o termo, quem rodou o import, o nome no cabeçalho do sistema e a coluna "Nome" de Administração › Usuários.',
    },

    {
      tipo: 'titulo',
      id: 'usuarios-editar',
      texto: 'Mudar o cargo ou as filiais de alguém',
    },
    {
      tipo: 'passos',
      titulo: 'Mudar o cargo ou as filiais de escrita',
      itens: [
        'Em Administração › Usuários, use "Editar" na linha da pessoa. O diálogo se chama "Cargo e filiais de escrita" e não mexe em nome nem em e-mail — esses são dela.',
        `Escolha o "Cargo". Com ${PAPEL_ROTULO.operador} aparece a lista "Filiais de escrita", e ao menos uma tem de estar marcada. ${PAPEL_ROTULO.admin} e ${PAPEL_ROTULO.consulta} dispensam a lista — o primeiro passa a escrever em todas as filiais, o último em nenhuma.`,
        `O cargo ${PAPEL_ROTULO.dev} não aparece na lista de cargos: ele é do suporte do sistema e não se concede a usuários da empresa. A recusa não é só da tela — abrir o endereço na mão também não passa.`,
        'A mudança vale no próximo carregamento de tela da pessoa: os botões que o cargo novo não permite desaparecem, e os que ele passa a permitir aparecem. Ninguém precisa sair e entrar de novo.',
        `Você não muda o SEU próprio cargo, e o sistema não deixa o último administrador ativo ser rebaixado — sem essa trava um clique errado trancaria a administração para todo mundo. Nessa conta entra só o cargo ${PAPEL_ROTULO.admin} da empresa: o suporte do sistema não conta. Nos dois casos a tela recusa e explica o motivo.`,
        'Nada do que a pessoa já registrou muda de dono ou desaparece: o histórico é imutável, e o nome dela continua na linha do tempo do que fez.',
      ],
    },

    {
      tipo: 'titulo',
      id: 'usuarios-desativar',
      texto: 'Desativar e reativar quem saiu (ou voltou)',
    },
    {
      tipo: 'passos',
      titulo: 'Desativar o acesso de alguém que saiu',
      itens: [
        'Em Administração › Usuários, use "Desativar" na linha da pessoa. É o caminho para quem saiu da equipe, trocou de função ou está afastado — não apague a conta.',
        'Como a ação corta o acesso de alguém, ela pede confirmação: o diálogo "Desativar o acesso de" nomeia a pessoa e explica o efeito. O foco começa em "Cancelar", então um Enter distraído não desativa ninguém.',
        'O efeito é imediato: no próximo carregamento de tela ela cai no login, mesmo que estivesse com o sistema aberto, e uma tentativa de gravar antes disso é recusada com "Seu acesso foi desativado. Fale com um administrador.". O login também deixa de aceitar a senha dela — a não ser que a mesma conta ainda tenha acesso a outra empresa do sistema: aí ela continua entrando, mas aqui não lê nem escreve nada.',
        'A linha continua na tabela, com a situação "Desativado" — é assim que se sabe que aquela conta existiu e quem ela foi na linha do tempo dos registros antigos. Desativar não apaga nada do histórico dela.',
        '"Reativar" é o mesmo caminho, na direção contrária, e é um clique só: o acesso volta no carregamento seguinte, com o cargo e as filiais que estavam gravados.',
        'Você não desativa a si mesmo (o botão fica desligado na sua própria linha), e o último administrador ativo não pode ser desativado. A tela recusa e diz por quê.',
      ],
    },

    {
      tipo: 'titulo',
      id: 'usuarios-tirar',
      texto: 'Tirar da empresa quem não volta',
    },
    {
      tipo: 'passos',
      titulo: 'Tirar uma pessoa da empresa',
      itens: [
        'Em Administração › Usuários, use "Tirar da empresa" na linha da pessoa. É o caminho para quem saiu da empresa e não vai voltar.',
        'A ação pede confirmação, e o diálogo explica o efeito: a pessoa sai da lista de usuários e perde o acesso a esta empresa. Ao confirmar, aparece "Pessoa tirada da empresa.".',
        `O nome dela continua no histórico: o que ela registrou segue com o nome dela, e a ação entra na aba "Auditoria" como "${ACAO_ROTULO.usuario_tirado}".`,
        'Se ela não tiver acesso ativo em outra empresa do sistema, o login dela fica bloqueado; se tiver, ela continua entrando, mas aqui não lê nem escreve nada.',
        'Para trazê-la de volta, é preciso convidar de novo, por "Convidar usuário": o convite escolhe outra vez o cargo e as filiais.',
        'Você não tira a si mesmo, nem o último administrador ativo, nem a conta do suporte do sistema. A tela recusa e diz por quê.',
      ],
    },
    {
      tipo: 'tabela',
      colunas: ['', '"Desativar"', '"Tirar da empresa"'],
      linhas: [
        ['A linha na tabela', 'Continua, com a situação "Desativado"', 'Sai da lista de usuários'],
        ['O nome nos registros', 'Continua no histórico', 'Continua no histórico'],
        ['A volta', '"Reativar", um clique, com o cargo e as filiais gravados', 'Só por convite: "Reativar" não traz de volta quem foi tirado'],
        ['Quando usar', 'Afastamento, troca de função, saída que pode se desfazer', 'Saída da empresa, sem volta prevista'],
      ],
    },

    {
      tipo: 'titulo',
      id: 'usuarios-dev',
      texto: `As três ações que só o cargo ${PAPEL_ROTULO.dev} tem`,
    },
    {
      tipo: 'paragrafo',
      texto: `Na linha de cada pessoa, o suporte do sistema (cargo ${PAPEL_ROTULO.dev}) vê um botão "⋯" além de "Editar" e "Desativar". Ele abre o grupo "Gestão avançada", com três ações que nenhum outro cargo enxerga: "Alterar e-mail de login…", "Encerrar sessões abertas…" e "Apagar conta…". Quem tem outro cargo não vê o botão, e abrir o endereço na mão também não passa — a resposta é "Esta ação é restrita ao cargo ${PAPEL_ROTULO.dev}." e nada é gravado.`,
    },
    {
      tipo: 'passos',
      titulo: 'Alterar o e-mail de login de uma conta',
      itens: [
        'É o caminho de quem mudou de endereço corporativo (troca de sobrenome, mudança de empresa dentro do grupo) — não serve para criar uma conta nova.',
        'Em "⋯" › "Alterar e-mail de login…", o diálogo "Alterar o e-mail de …" mostra o "E-mail de hoje" e pede o "Novo e-mail".',
        `O e-mail novo continua tendo de terminar com um dos finais da sua empresa (${ONDE_ESTA_A_LISTA}): fora disso a tela avisa "${msgEmailForaDosDominios('…')}" e o botão não conclui. E-mail já usado por outra conta também é recusado, com o motivo escrito.`,
        'Confirme em "Alterar e-mail". A troca vale na hora: no próximo login a pessoa entra com o endereço novo, o antigo deixa de servir, ela não precisa confirmar nada por e-mail e a senha dela continua a mesma.',
        'Cargo, filiais de escrita, nome e todo o histórico ficam como estavam. A troca entra na aba "Auditoria", com o endereço antigo e o novo.',
      ],
    },
    {
      tipo: 'passos',
      titulo: 'Apagar uma conta de vez',
      itens: [
        'Apagar não é desativar: é o caminho definitivo. A conta deixa de existir, a pessoa não entra mais e a linha some da tabela de usuários — não há "Reativar" depois.',
        'O HISTÓRICO DELA CONTINUA NO SISTEMA, com o nome dela. Movimentações, lançamentos de item, termos e anotações que ela registrou permanecem exatamente como estão, porque o registro do que aconteceu não se apaga.',
        'O e-mail dela fica livre: dá para convidar alguém com esse mesmo endereço outra vez, e será uma conta nova, do zero.',
        'Em "⋯" › "Apagar conta…", o diálogo "Apagar a conta de …?" repete esses três efeitos e pede a confirmação: "Para confirmar, digite o e-mail da conta". O endereço aparece logo acima do campo; enquanto o que você digitar não bater com ele, o botão "Apagar conta" continua desligado. O foco começa em "Cancelar".',
        'Você não apaga a sua própria conta (a opção vem desligada na sua linha), e o sistema não deixa apagar a última conta que ainda abre a Administração.',
        'Na dúvida, DESATIVE: corta o acesso do mesmo jeito, é reversível com um clique e mantém a linha na tabela. Apagar é para conta criada por engano ou que não pode mais existir. A exclusão entra na aba "Auditoria".',
      ],
    },
    {
      tipo: 'passos',
      titulo: 'Encerrar as sessões abertas de alguém',
      itens: [
        'Serve para computador esquecido logado, aparelho perdido ou suspeita de senha vazada: a pessoa passa a precisar entrar de novo com e-mail e senha nos aparelhos em que estava conectada.',
        'Em "⋯" › "Encerrar sessões abertas…", o diálogo "Encerrar as sessões de …?" explica o efeito e o limite. Confirme em "Encerrar sessões".',
        'O limite está escrito na própria tela e é honesto: isto NÃO corta o acesso na hora. O que cai é a renovação — se a pessoa estiver com o sistema aberto neste momento, aquela sessão pode continuar valendo por até cerca de 1 hora.',
        'Para cortar imediatamente, leitura e escrita, o caminho é "Desativar" o acesso dela: aí vale no carregamento seguinte de tela. Encerrar sessões não mexe no cargo, nas filiais nem no histórico.',
        'Encerrar as sessões da sua própria conta inclui a aba em que você está: você também vai precisar entrar de novo. O encerramento entra na aba "Auditoria".',
      ],
    },
    {
      tipo: 'nota',
      texto: `As contas do suporte do sistema não são geridas por empresa nenhuma: se uma linha dessas aparecer na lista, as ações dela vêm desligadas, com o aviso "Conta do suporte do sistema". Conceder o cargo ${PAPEL_ROTULO.dev} também não é possível: ele nem aparece na lista de cargos, e forjar o endereço não adianta — a recusa é "${MSG_DEV_NAO_SE_CONCEDE}", e vem antes de qualquer gravação.`,
    },

    {
      tipo: 'titulo',
      id: 'usuarios-reenvio',
      texto: 'Quem já tem conta e esqueceu a senha',
    },
    {
      tipo: 'passos',
      titulo: 'Reenviar o acesso de quem já existe',
      itens: [
        'Não há tela de "esqueci minha senha": a tela de login diz "Esqueceu a senha? Peça a um administrador para reenviar o convite."',
        'O caminho curto: em Administração › Usuários, use "Gerar novo link" na PRÓPRIA linha da pessoa — sem redigitar o e-mail. O diálogo "Link de acesso gerado" abre com o endereço pronto para copiar.',
        'O caminho longo, que continua valendo: use "Convidar usuário" e informe o MESMO e-mail da pessoa.',
        'Em qualquer um dos dois, o sistema reconhece que a conta já existe e a tela mostra "Link de acesso gerado", explicando que ao abrir o link a pessoa clica em "Continuar", informa nome e sobrenome e define uma nova senha.',
        'Copie o link e entregue como no convite normal. Na tela seguinte, quem JÁ tinha informado nome e sobrenome os encontra preenchidos e só confere; quem nunca informou (a coluna "Nome" ainda mostra o e-mail dela) encontra os dois campos VAZIOS e precisa preenchê-los para concluir — é o caso de todo mundo que já usava o sistema antes de os dois campos existirem.',
        'O cargo e as filiais de quem já existe NÃO se perdem nem se redefinem por aqui: reenviar o acesso só devolve a senha. Para mudar o cargo, edite a linha da pessoa.',
        'As contas do suporte do sistema não oferecem "Gerar novo link" — e não é excesso de zelo: quem abre um link de recuperação DEFINE a senha daquela conta.',
      ],
    },
    {
      tipo: 'nota',
      texto:
        'Como saber quem ainda não usou o convite: a coluna "Situação" mostra "Aguardando primeiro acesso" enquanto a pessoa nunca tiver entrado. Some assim que ela define a senha e entra pela primeira vez. Quando a consulta de contas falha — e aí o aviso vermelho aparece no topo da tela —, o sistema deixa de afirmar isso sobre quem já tem nome, em vez de acusar a equipe inteira.',
    },
    {
      tipo: 'nota',
      texto:
        'A lista de Usuários vem do mais RECENTE para o mais antigo — quem você acabou de convidar está no topo. E há um campo de busca acima da tabela: digite nome, e-mail, cargo ou filial e a contagem ao lado mostra "N de M".',
    },

    {
      tipo: 'titulo',
      id: 'usuarios-auditoria',
      texto: 'A trilha das ações administrativas',
    },
    {
      tipo: 'lista',
      itens: [
        'A área de usuários tem três abas: "Usuários", "Auditoria" e "Domínios". A "Auditoria" é a lista do que foi feito na administração, do mais recente para o mais antigo, com as colunas "Quando", "Ação", "Sobre", "Detalhe" e "Quem fez".',
        `Ficam registrados: ${ACOES_AUDITADAS}.`,
        'A lista tem filtro por tipo de ação (o seletor começa em "Todas as ações") — é por ele que se responde "quem promoveu essa pessoa a administrador?" ou "quem revogou aquela senha?".',
        'A trilha só recebe linhas novas: ninguém edita nem apaga um registro, nem quem é administrador. Um registro errado se corrige com a ação certa depois, que entra como uma linha nova.',
        'A aba é visível só a quem abre a Administração, e vale uma olhada de vez em quando — quem ainda precisa de acesso, quem virou consulta, qual senha antiga ainda circula.',
      ],
    },

    {
      tipo: 'titulo',
      id: 'usuarios-dominios',
      texto: 'Os domínios de e-mail da empresa',
    },
    {
      tipo: 'lista',
      itens: [
        'A aba "Domínios" de Administração › Usuários mostra os finais de e-mail aceitos pela sua empresa (por exemplo, "@empresa.com.br"). O convite só aceita e-mail com um dos finais da lista — e o mesmo vale para a troca de e-mail de login.',
        'Quem abre a Administração vê a lista. Só o suporte do sistema acrescenta ou retira um domínio: para ele a aba tem o campo "Novo domínio" com o botão "Acrescentar", e um "Retirar" em cada linha. Precisa de um domínio novo? Peça ao suporte do sistema.',
        'Retirar um domínio não tira ninguém: quem já tem acesso continua entrando. Os próximos convites, e os links de acesso gerados por esta empresa, deixam de aceitar aquele final. O último domínio da lista não sai.',
        `Cada mudança entra na aba "Auditoria", como "${ACAO_ROTULO.dominio_acrescentado}" ou "${ACAO_ROTULO.dominio_retirado}".`,
      ],
    },

    {
      tipo: 'titulo',
      id: 'senhas-criar',
      texto: 'Criar e entregar uma senha de acesso',
    },
    {
      tipo: 'passos',
      titulo: 'Criar uma senha de acesso aos relatórios',
      itens: [
        'Vá a Administração › Senhas de acesso. A tabela traz "Rótulo", "Criada em", "Último uso", "Formato", "Status" e "Ações"; sem nenhuma criada, a tela diz "Nenhuma senha de acesso criada ainda."',
        'A coluna "Formato" diz se a senha é do formato "Atual" (abre os relatórios) ou "Antigo — não abre mais": as senhas criadas antes da versão 1.76.0 ficam na lista até serem revogadas, mas não abrem nada. Crie uma nova para quem ainda usa a antiga e revogue a antiga.',
        'Use "Nova senha". No diálogo "Nova senha de acesso", preencha o "Rótulo" — é o nome que identifica quem vai usar aquela senha. O campo mostra um exemplo em cinza, só como sugestão de formato: escreva ali o nome da filial ou do parceiro que vai usar a senha, porque é por esse rótulo que você a revoga depois.',
        'Digite a "Senha" (mínimo 8 caracteres) ou use o botão "Gerar", que monta uma senha forte sem caracteres ambíguos.',
        'Use "Criar senha". A tela vira "Senha criada — copie agora": esta é a ÚNICA vez que a senha aparece. Ela mostra o "Endereço de entrada" (a página pública de acesso por senha) e a senha, cada um com o seu botão.',
        'O caminho mais rápido é "Copiar link e senha": ele copia uma mensagem pronta com o rótulo, o endereço e a senha, para colar direto no Teams ou no WhatsApp. Guarde antes de fechar com "Concluir".',
        'Quem recebe entra pelo endereço, digita a senha em "Senha de acesso" e usa "Entrar".',
      ],
    },
    {
      tipo: 'nota',
      texto:
        'Ficou a dúvida "essa senha ainda é a que eu passei?": use "Testar senha…" na linha da senha ATIVA, digite o que você acha que é a senha e o sistema responde só "Confere" ou "Não confere". Nada é alterado, e o texto digitado não é guardado nem registrado em lugar nenhum. Senha revogada não oferece o teste — ela já não abre o relatório, confira ou não.',
    },
    {
      tipo: 'nota',
      texto:
        'O endereço de entrada agora é próprio da empresa — a tela devolve o link pronto ao criar a senha, e é esse link que você entrega. As senhas criadas antes da versão 1.76.0 deixaram de funcionar: crie novas em Administração › Senhas de acesso, entregue o link novo e revogue as antigas. Pela senha, o gestor vê o relatório ao vivo e os relatórios gerados, sem nomes de pessoas e sem a seção de pendências.',
    },
    {
      tipo: 'nota',
      texto:
        'O que a senha de acesso abre: só os relatórios. Quem entra por ela não vê ativos, movimentações, itens, pendências, a administração nem esta documentação, e não tem como exportar as listas de operação. A coluna "Último uso" mostra quando aquela senha foi usada pela última vez (ou "nunca", se ninguém a usou ainda) — é o jeito de saber se uma senha antiga ainda está em uso antes de revogá-la.',
    },

    { tipo: 'titulo', id: 'senhas-revogar', texto: 'Revogar e reativar' },
    {
      tipo: 'passos',
      titulo: 'Revogar uma senha de acesso',
      itens: [
        'Em Administração › Senhas de acesso, use "Revogar" na linha da senha. Como a ação corta o acesso de alguém, ela pede confirmação: o diálogo "Revogar senha de acesso?" nomeia o rótulo e explica que quem usa aquela senha perde o acesso aos relatórios no próximo carregamento.',
        'O foco começa em "Cancelar" — o Enter nunca revoga sem querer. Confirme em "Revogar".',
        'A linha passa a mostrar o status "Revogada" e o botão vira "Reativar". Reativar é um clique só, na mesma lista: só o caminho destrutivo pede confirmação.',
        'Cada senha é independente: revogar uma não afeta as outras. Se uma senha vazou, revogue só aquela e crie uma nova com outro rótulo.',
        'Se a rede cair no meio, o aviso diz em que estado a senha ficou ("Não foi possível revogar a senha — ela continua ativa.") — não revogue "por garantia": recarregue a lista e confira o status.',
      ],
    },

    {
      tipo: 'tabela',
      colunas: ['O que aparece', 'O que significa', 'Como sair'],
      linhas: [
        [
          msgDominioNaoAceito('…'),
          `O e-mail digitado não termina com nenhum dos finais aceitos pela sua empresa (a tela mostra a lista no lugar das reticências; ${ONDE_ESTA_A_LISTA}).`,
          'Peça o e-mail corporativo da pessoa. Não há como convidar um e-mail pessoal.',
        ],
        [
          'Esta ação é restrita a administradores.',
          `Você abriu um caminho da Administração com um cargo que não a alcança — ela é do cargo ${PAPEL_ROTULO.admin}. Nada foi gravado.`,
          `Peça a um ${PAPEL_ROTULO.admin} para fazer, ou para mudar o seu cargo se essa passou a ser a sua função.`,
        ],
        [
          MSG_DEV_NAO_SE_CONCEDE,
          `Você tentou dar o cargo ${PAPEL_ROTULO.dev} a alguém. Ele é do suporte do sistema. Nada foi gravado.`,
          `Escolha ${PAPEL_ROTULO.admin}, ${PAPEL_ROTULO.operador} ou ${PAPEL_ROTULO.consulta}: o cargo ${PAPEL_ROTULO.dev} não se concede a usuários da empresa.`,
        ],
        [
          MSG_SO_DEV_APAGA,
          `Apagar uma conta é privativo do cargo ${PAPEL_ROTULO.dev}. Nada foi apagado.`,
          'Para tirar o acesso de quem saiu, use "Desativar" na linha da pessoa (corta o acesso do mesmo jeito e é reversível) ou, se ela não volta, "Tirar da empresa".',
        ],
        [
          'Não foi possível gerar o link de convite. Tente de novo.',
          'A geração do convite falhou no caminho.',
          'Tente de novo pelo mesmo botão; o e-mail digitado continua no campo.',
        ],
        [
          'Não foi possível montar o link (endereço do site ausente).',
          'O sistema não conseguiu montar o endereço do convite.',
          'Avise o administrador do sistema: nenhum convite foi gerado.',
        ],
        [
          'Seu link expirou. Peça um novo convite ao administrador.',
          'O link de convite passou da validade ou já tinha sido usado.',
          'Gere outro convite para o mesmo e-mail em Administração › Usuários.',
        ],
        [
          'Seu acesso foi desativado. Fale com um administrador.',
          'A conta foi desativada — por isso a tela devolve ao login e nada é gravado.',
          'Se foi engano, um administrador reativa a conta na tabela de usuários e o acesso volta no carregamento seguinte.',
        ],
        [
          'Não foi possível criar a senha.',
          'A senha de acesso não chegou a ser criada.',
          'Tente de novo — o rótulo e a senha digitados continuam no diálogo.',
        ],
        [
          'Senha inválida.',
          'A senha digitada na entrada dos relatórios não confere ou foi revogada.',
          'Confira o que foi entregue; se a senha foi revogada, crie e entregue uma nova.',
        ],
        [
          'Muitas tentativas. Aguarde um instante e tente de novo.',
          'Houve muitas tentativas seguidas de entrada por senha.',
          'Espere um pouco antes de tentar outra vez.',
        ],
      ],
      legenda: 'Mensagens do convite, do cargo e da senha de acesso, e a saída de cada uma.',
    },

    {
      tipo: 'links',
      itens: [
        { slug: 'acesso-e-sessoes', ancora: 'acesso-cargos', texto: 'O que cada cargo vê e faz' },
        { slug: 'administracao' },
        { slug: 'problemas-import-e-acesso' },
        { slug: 'mensagens-de-erro' },
      ],
    },
  ],
}
