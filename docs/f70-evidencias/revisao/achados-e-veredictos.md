# Revisão adversarial da F70 — achados e veredictos (07/12/2026)

Workflow de revisão (4 lentes: vazamento de leitura, guardas de escrita, contexto/cookie/rotas, travas e testes) com voto
cético por achado. Saída abaixo como o workflow devolveu; a resolução de cada achado confirmado está no fim.

```

#1 [vazamento-leitura] importante -> real importante: Mesa de conflitos: ladosDosAtivos e acervoDosAtivos chamados sem a empresa da guarda
  src/lib/actions/conflitos.ts:148
  CEN: Administrador que alcança A e B, com A escolhida, chama resumoExclusaoConflito com ids de ativos de B. A action usa exigirAdmin mas chama ladosDosAtivos(supabase, ids) sem passar aut.empresaId. A leitura de v_conflitos_filiais fica sem o filtro de empresa, e a RLS mostra A+B. Devolve patrimônio, service tag, colaborador, setor, filial e contagens de B. Em apagarConflito (linhas ~219-220), acervoDosAtivos e ladosDosAtivos também ficam sem empresa. Acima do cap, o backup em arquivo é gravado com as linhas completas de B (ativos, movimentações, termos) no caminho de A, antes de a RPC recusar com 42501.
  FIX: Passar `empresaDaMesa`/`aut.empresaId` nas três chamadas e tornar o parâmetro `empresa` obrigatório nas duas funções.

#2 [vazamento-leitura] importante -> real importante: Resolução de pendência de item lê o catálogo inteiro e casa tipo/item por slug entre empresas
  src/lib/actions/pendencias.ts:185
  CEN: Conta que alcança A e B (plataforma, dev, admin compartilhado) resolve uma pendência de item da empresa A com A escolhida. montarLancamentosDaResolucao lê tipos_item e itens sem daEmpresa, então a RLS entrega as linhas de A e B. resolverItemDoSlug faz `tipos.find(t => t.slug === alvo)`, e o slug só é único por empresa. Se B tiver o mesmo slug (por exemplo 'mouse'), o primeiro casamento pode ser o tipo e o item de B. O lançamento é montado com o item_id de B para uma pendência de A. A RPC recusa por empresa ou o lançamento sai com o item errado.
  FIX: Resolver `empresaDaFilial` antes e ler tipos_item e itens com `daEmpresa(..., empresa)`. Reclassificar essas duas exceções na trava 8.

#3 [vazamento-leitura] menor -> real menor: buscarSaldoDoColaborador consulta rel_saldo_colaborador por id sem conferir a empresa
  src/lib/actions/colaboradores.ts:410
  CEN: A guarda (exigirPapel) devolve cargo.empresaId, mas saldoDoColaborador(colaboradorId) chama a RPC invoker só com o id recebido do cliente. Para quem alcança A e B, passar o uuid de um colaborador de B devolve item, filial e quantidade de B, enquanto A está escolhida. A trava 8 só varre `.from()`, então a leitura por RPC com id do cliente não é coberta por nenhuma trava.
  FIX: Conferir o colaborador por `daEmpresa(from('colaboradores').select('id').eq('id', id), cargo.empresaId)` antes da RPC, ou filtrar as linhas devolvidas pelas filiais da empresa.

#4 [escrita-guardas] importante -> real importante: reabrirPendenciaItem: o cargo de admin é conferido na empresa escolhida, mas a escrita vale pelo cargo na empresa das filiais
  src/lib/actions/pendencias.ts:328
  CEN: Conta compartilhada: admin na empresa A e operador na B, com A escolhida. A ação recebe ids de pendências resolvidas de uma filial da B (aba antiga, ou id forjado). exigirAdmin passa porque lê o cargo na escolhida A. Depois exigirEscritaEm (linha 350) lê o cargo na empresa das filiais, B, e devolve ok com papel 'operador' sem recusar. A action não confere aut.papel e chama a RPC reabrir_pendencias_item_com_estornos. Pelo que li nas migrations 0122 e 0202, a RPC não exige admin; só a escrita na filial. O operador de B reabre pendências e estorna lançamentos, o que é restrito a admin.
  FIX: Depois de exigirEscritaEm em reabrirPendenciaItem, recusar com MSG_SO_ADMIN se !papelAtende(aut.papel, 'admin'). Procurar outro uso de exigirAdmin seguido de exigirEscrita(Em) com alvo vindo do banco.

#5 [escrita-guardas] importante -> real importante: gerarRelatorio: o Consolidado gerado de uma aba velha grava o snapshot na empresa errada, sem conferir o render
  src/lib/actions/relatorios.ts:90
  CEN: A pessoa abre /relatorios/consolidado com a empresa A e troca para B em outra aba. Na aba antiga clica em Gerar. A action usa aut.empresaId (B) em recorteDaEmpresa e fonteDoOperador e grava o snapshot com empresa_id = B. Fica um relatório de B sob a leitura de que era de A. No caso por filial, o slug (único só dentro da empresa) é resolvido em B. Se existir o mesmo slug em B, o relatório sai da filial homônima errada, sem erro nenhum.
  FIX: Enviar empresaDoRender no input de gerarRelatorio e chamar conferirEmpresaDoRender(aut, …) logo após exigirPapel, antes de qualquer leitura. Tirar a action das ISENTAS.

#6 [contexto-cookie-rotas] importante -> real importante: /ativos e /movimentacoes ignoram o aviso de filial de outra empresa (?filial= caso c da §3)
  src/app/(app)/ativos/page.tsx:121
  CEN: Sessão com 2 empresas alcançáveis, A escolhida. Abrir /ativos?filial=<id de filial da empresa B> ou /movimentacoes?filial=<id de filial de B>. O código faz `await recusarFilialInexistente(...)` e descarta o retorno (movimentacoes/page.tsx:87 é igual). A função devolve `AvisoDeOutraEmpresa`, mas a página segue. A interseção de `efetivar` esvazia a lista e a tela mostra "nada com esses filtros".
  FIX: Em ativos/page.tsx e movimentacoes/page.tsx, trocar a chamada solta por `const aviso = await recusarFilialInexistente(...)` e `if (aviso) return <Pagina><RegistroDeOutraEmpresa empresas={aviso.empresas} rota={rotaComBusca('/ativos', sp)} /></Pagina>`. Fazer o mesmo em movimentacoes. Acrescentar teste de rota para `?filial=` de B com A escolhida.

#7 [contexto-cookie-rotas] importante -> real menor: Layout persistente fica velho quando outra aba troca a empresa (cookie compartilhado)
  src/app/(app)/layout.tsx:158
  CEN: A mesma conta tem duas abas abertas com a empresa A. Na aba 2 troca-se para B, o que grava o cookie `empresa_escolhida`, e o cookie é compartilhado entre abas. Na aba 1, a navegação suave (clique em link) renderiza a PAGE com o cookie novo (dados de B), mas o layout de `(app)` não é re-renderizado em navegação suave. O header e o seletor continuam mostrando A. O `EscopoDoNavegador` continua com o slug de A.
  FIX: Derivar o escopo do navegador e o seletor de algo que acompanhe a page (por exemplo, a page expõe a empresa do render a um componente cliente que compara com o slug do layout e dispara refresh/aviso), ou forçar o layout a revalidar. Registrar a limitação se for aceita.

#8 [travas-testes] importante -> real menor: Trava de leitura de `filiais` usa janela de 260 caracteres e `split(';')`, que não funciona em código sem ponto e vírgula
  src/lib/validators/../empresa/sem-mistura.test.ts:99
  CEN: O projeto não usa `;` (Prettier). Então `janela.split(';')[0]` é a janela inteira de 260 caracteres e cobre as instruções seguintes. Código que passa na trava: `const { data } = await client.from('filiais').select('id, nome')` seguido, nas linhas abaixo, de `.update(...)` ou de um `.eq('empresa_id', x)` de outra consulta. O `.update(` faz a leitura ser classificada como escrita e ela é pulada. O `empresa_id` da instrução vizinha satisfaz `/empresa_id/.test(resto)`. `.select('id, empresa_id')` sem nenhum filtro também passa. Uma lista de filiais de A+B na tela escapa sem ser acusada.
  FIX: Delimitar a leitura pela cadeia de métodos, exigir `daEmpresa(` ou `.eq('empresa_id'` nela, e trocar a isenção por arquivo por (arquivo × função × contagem), como `EXCECOES` do leitor-direto.

#9 [travas-testes] importante -> real menor: Trava 8 (leitor direto) aprova por declaração, não por consulta: um `daEmpresa` isenta todas as outras leituras da mesma função
  src/lib/empresa/leitor-direto.test.ts:167
  CEN: `aplica` é `APLICA_EMPRESA.test(corpo da declaração)`, ou a declaração chama outra que contém `daEmpresa`. Uma função com `daEmpresa(supabase.from('ativos')...)` e um `.from('movimentacoes').select(...).eq('ativo_id', x)` ou `.from('colaboradores')` sem empresa passa sem exceção nominal. Já acontece hoje: `carregarFichaDestrutiva` (movimentacoes, anotacoes, pendencias_item, termos_gerados), `montarBackupDoReset`, `queryHistorico` e `listarMovimentacoes` só passam por essa herança. Também `declaracoesDeTopo` só reconhece `function`/`const` na coluna 0, então uma leitura dentro de um objeto ou handler indentado é atribuída à função de topo vizinha.
  FIX: Casar o filtro com a própria cadeia da leitura: `daEmpresa(`/`recortarPorUnidade(` como pai imediato do `.from(...)`, ou `.eq('empresa_id'` na cadeia. As demais viram exceção nominal.

REFUTADOS:
 - [vazamento-leitura] Resumo e fila de consolidação de colaboradores misturam as empresas (lacuna declarada) (src/lib/queries/colaboradores.ts:273) :: O comportamento é real mas é uma lacuna declarada, não um defeito novo da F70. O resumo (colaboradores.ts:273) lê v_colaboradores_consolidacao sem recorte, e a fila agrega por nome_chave sem empresa. 
 - [escrita-guardas] aplicarImport e validarImport não comparam a empresa da filial do plano com a empresa da guarda (src/lib/actions/importar.ts:547) :: O cenário existe, mas não produz dano nem autorização indevida. Na aplicarImport, a guarda exigirAdmin e a conferência do render valem para a empresa escolhida, e a empresa do plano vem de empresaDaFi
 - [travas-testes] Catraca da empresa da sessão conta só os nomes `aut|cargo|guarda`.empresaId e remove `//` de dentro de strings (src/lib/auth/empresa-legada-catraca.test.ts:96) :: O achado descreve só limitações hipotéticas da heurística de um teste (regex que não vê `acesso.empresaId`, `//` dentro de string, chamarRpc com cliente inline). Não aponta nenhum arquivo real em que 
 - [travas-testes] Asserção tautológica na trava 10 (nada muda) para a lista de slugs na família 'empresa', e a mistura de empresas com lista não é testada (src/lib/empresa/nada-muda.test.ts:160) :: O fato descrito é verdadeiro, mas não é um defeito concreto da F70. Em src/lib/empresa/nada-muda.test.ts:167 a asserção `slugsSem.some(l => l.empresa === EMP)` é fraca. Em src/lib/queries/recorte-cons
 - [travas-testes] Exceções POR_ID/MESA do leitor direto são só contadas, e a descrição da lacuna MESA ficou obsoleta (src/lib/empresa/leitor-direto.test.ts:263) :: A parte factual procede, mas não é defeito. Em leitor-direto.test.ts:263 o texto da categoria MESA diz que a mesa 'ainda filtra por slug'. O código atual de src/lib/queries/conflitos.ts já usa daEmpre
```

## Resolução (07/12/2026, antes do 1º commit da fase)

| # | Achado | Resolução | Prova |
|---|---|---|---|
| 1 | Mesa de conflitos lia lados e backup sem a empresa | `empresa` OBRIGATÓRIA em `ladosDosAtivos`/`acervoDosAtivos`; as três chamadas passam a da guarda | `revisao-f70.test.ts` (achado 1); tsc recusa a chamada sem empresa |
| 2 | Catálogo da resolução de pendência lido de A+B | `empresaDaFilial` antes; `daEmpresa` em `tipos_item` e `itens`; as 2 exceções saíram da trava 8 | `leitor-direto.test.ts` (77 entradas); catraca do helper (`pendencias.ts`: 2) |
| 3 | Saldo de pessoa por id sem conferir a empresa | a pessoa é lida com `daEmpresa` na escolhida antes da RPC; de outra empresa → "Colaborador não encontrado." | `revisao-f70.test.ts` (achado 3, dois casos) |
| 4 | Reabrir pendência: admin na escolhida, escrita pelo cargo na empresa das filiais | `papelAtende(aut.papel, 'admin')` depois de `exigirEscritaEm`; só esta action combina as duas guardas | `revisao-f70.test.ts` (achado 4, dois casos) |
| 5 | `gerarRelatorio` sem a conferência do render | `empresaDoRender` no input, `conferirEmpresaDoRender` antes de qualquer leitura; saiu das ISENTAS (8 → 7) e entrou na tabela | trava 9: fonte + dupla aba (122 testes) |
| 6 | `/ativos` e `/movimentacoes` descartavam o aviso de `?filial=` de outra empresa | o retorno vira `<RegistroDeOutraEmpresa>`; trava nova em `unidades/rotas.test.ts`: nenhuma rota chama o helper como instrução solta | `rotas.test.ts` |
| 7 | Layout velho quando outra aba troca a empresa | o provider do escopo anuncia o slug entre abas (`BroadcastChannel`) e a aba que ouve outro mostra "A empresa mudou em outra aba" com Recarregar | `escopo-do-navegador.dom.test.tsx` (2 casos) |
| 8 | Trava de `filiais` com janela de 260 caracteres | delimitada pela cadeia de métodos; só a IGUALDADE aprova | `sem-mistura.test.ts` (3 casos sintéticos novos) |
| 9 | Trava 8 aprova por declaração | **limite declarado** no cabeçalho da trava; backlog F70B (aprovar por consulta e nominar as heranças) | — |

Refutados (5): registrados acima com o motivo do voto; o texto obsoleto da categoria MESA (refutado como defeito) foi
corrigido mesmo assim — a categoria saiu, porque a igualdade `daEmpresaDaMesa` passou a contar na trava.
