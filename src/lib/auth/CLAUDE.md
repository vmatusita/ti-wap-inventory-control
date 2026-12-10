# CLAUDE.md — src/lib/auth/

Carrega quando você lê/edita algo aqui. O **modelo de acesso** (cargos, exceções de escrita,
o que só o dev faz) já está condensado na raiz — regra transversal, porque uma Server Action
em `src/lib/actions/relatorios.ts` precisa dele sem nunca abrir este diretório. Aqui só o que
importa para quem mexe NESTE código: implementação, não a política.

## O que cada arquivo é

- **Os domínios de login são da EMPRESA, e só do banco.** A tabela `empresa_dominios` (migration `0218`; o trigger
  `handle_new_user` a lê desde a `0222`, sem domínio literal no corpo) é lida por `dominiosDaEmpresa(aut.empresaId)`
  (`src/lib/queries/admin.ts`) na Server Action — para a empresa da GUARDA, nunca do formulário — e pelo Server Component, que a
  passa por prop ao `'use client'`. O retrato TS dos domínios da WAP saiu do repositório na F71 (PLAN-F71 decisão 13): a ajuda
  aponta para a aba "Domínios" de Administração › Usuários. A trava é `espelho-dominios.test.ts` (o arquivo não existe, ninguém o
  importa, e literal com domínio real em `src/` fora de teste só na lista CONTADA). `src/lib/validators/dominios-sql.test.ts`
  confere o seed das migrations contra o D1 de `supabase/tests/dominios_login.sql` (D0–D5, no CI) e o corpo vigente do gatilho.
  Acrescentar ou retirar domínio é pela aba "Domínios", só pela plataforma (RUNBOOK, Anexo F70C) — não é migration.
- `dominios-texto.ts` (F70C) — módulo **PURO**: `textoDosDominios(lista)` (o "@a, @b ou @c" da frase, a partir da lista
  da empresa), `emailCasaDominios`, `msgDominioNaoAceito(texto)`, `msgEmailForaDosDominios(texto)`,
  `placeholderDoEmail(lista)` e `MSG_EMPRESA_SEM_DOMINIO` (lista vazia recusa todo e-mail). Os schemas do convite, do convite com
  vínculo e da troca de e-mail são FÁBRICAS em `src/lib/validators/admin.ts` (`criarConviteSchema(dominios)` e as irmãs), chamadas
  pela action com a lista lida; sem a lista, a action recusa. O banco continua a garantia (22023).
- `convite.ts` (F69) — módulo **PURO** (sem `server-only`, sem Supabase): dada a resposta do banco sobre o e-mail
  (`conta_por_email`, `RespostaConta`), decide o caminho do convite (`decidirConvite`: recusar, convidar, vincular sem
  link, vincular e gerar link) e do "Gerar novo link de acesso" (`decidirLinkDeAcesso`), com as frases em pt-BR. **Desde a F70C** `decidirConvite(resposta, papel, textoDominios)` recebe o texto dos
  domínios DA EMPRESA (lido pela action) e o vínculo **encerrado** ("Tirar da empresa") chega como NÃO-MEMBRO (`conta_por_email`): o
  reconvite cai em `vincular-sem-link`/`vincular-e-link` e `vincular_conta` REABRE a mesma linha com o cargo e as filiais do convite;
  `decidirLinkDeAcesso` de um encerrado responde "não é usuária desta empresa". **Decide pela
  resposta do banco e FALHA FECHADO**: resposta ausente (`null`) → recusa; nunca supõe "é um desconhecido". Só uma
  `DecisaoComLink` chega a `gerarLinkDeRecuperacao` (o ÚNICO `generateLink('recovery')` de `src/`). A tabela-verdade é o
  PLAN-F69 §4; `convite.test.ts` a cobre e lê a fonte das actions. Também mora aqui `respostaDeConta(linha)`, o mapeamento
  snake→camel ESTRITO da linha de `conta_por_email` (campo fora do tipo → `null` → recusa). Ordem das recusas: "domínio não
  aceito AQUI" vem ANTES de qualquer frase que revele o estado da conta em outra empresa.
- `conta-compartilhada.ts` (F69) — módulo **PURO**: `decidirLoginNoAuth(evento, resposta)` diz se o Auth bane, desbane ou não
  faz nada, a partir do par `tinha`/`tem` vínculo ativo que o banco devolve (`definir_situacao_na_empresa`, `vincular_conta`).
  Banir só quando a conta ficou SEM vínculo ativo em empresa nenhuma; desbanir só quando NÃO tinha nenhum; **sem resposta →
  nada** (e a action registra a falha). `ban_duration` só existe dentro de `aplicarLoginNoAuth` (`actions/admin.ts`), que só
  recebe uma decisão deste módulo — e no ban de emergência de `apagarUsuario` (`actions/dev.ts`), a exceção nomeada (ver
  `login-desejado.ts` abaixo). `respostaDeVinculos(linha)` é o mapeamento ESTRITO da linha de `vincular_conta` /
  `definir_situacao_na_empresa` (booleano que não é booleano → `null` → nada no Auth; nunca um `undefined` lido como "sem
  vínculo", que baniria). `conta-compartilhada.test.ts` lê a fonte.
- **REGRA DO AUTH ADMINISTRATIVO: a chamada ao Auth só vem DEPOIS da resposta do banco**, e só com a decisão destes dois
  módulos puros. As travas que a seguram: `conta-compartilhada.test.ts` (o ban só dentro de `aplicarLoginNoAuth`, com o
  ternário `banir ? BAN_INDEFINIDO : 'none'`, o 2º argumento de todo `decidirLoginNoAuth` vindo de `respostaDeVinculos`, e o
  literal do ban só neste módulo), `convite.test.ts` (os dois únicos chamadores de `gerarLinkDeRecuperacao`, nenhum
  `generateLink` além de invite/recovery, o 1º argumento das decisões tirado de `await contaPorEmail(`) e
  `queries/fronteira-admin.test.ts` (`auth.admin` só nos arquivos e métodos nomeados; `queries/admin.ts` com imports em allow-list).
- `login-desejado.ts` (F70C) — módulo **PURO**: a regra do login desejado e o protocolo de reconciliação com o Auth.
  `loginBloqueadoDesejado(conta)` (**bloqueada ⇔ perfil não arquivado, fora da plataforma, com ≥ 1 vínculo e nenhum ativo**;
  nulo = não se mexe; o encerrado conta como inativo) espelha `login_bloqueio_desejado` (`0246`) e a 14ª checagem — mudar a regra é
  mudar os três. `reconciliarLogin(deps, decisao)` escreve a decisão do commit, RELÊ do banco (`login_bloqueado_desejado`, a
  releitura) e, se o lido difere do escrito ou a escrita falhou, escreve o lido e relê, **até `MAX_ESCRITAS_LOGIN` = 3**; os
  desfechos `sem-resposta`, `sem-releitura` (escreveu e a releitura não respondeu), `falhou` (nada foi escrito) e `nao-convergiu`
  REGISTRAM a falha (escopos `ESCOPO_LOGIN_*`) e a action avisa o administrador — nunca supõe. **`aplicarLoginNoAuth`
  (`actions/admin.ts`) continua o ÚNICO caminho DA GESTÃO POR EMPRESA que escreve o ban no Auth**, só com uma `DecisaoLogin`
  tipada, e agora o faz PELA reconciliação (a escrita é a closure dele; os chamadores são o convite, desativar/reativar e tirar).
  **A exceção nomeada** é o ban de emergência de `apagarUsuario` (`actions/dev.ts`, só a plataforma): quando o Auth recusa
  apagar a conta, o perfil já está arquivado (fora da regra: o desejado é `null`) e o ban é o que impede o login — ele não passa
  pela reconciliação e uma escrita atrasada de outra ação em voo pode desfazê-lo (corrida estreita, registrada na revisão
  adversarial da F70C; `conta-compartilhada.test.ts` o admite por nome). `login-desejado.test.ts` roda a tabela do login, as
  corridas E1–E9 (e o E8b) com um Auth falso e a busca exaustiva com a propriedade ESTRITA; `conta-compartilhada.test.ts` trava a
  fonte.
- **"Tirar da empresa" (F70C)** — a action `tirarDaEmpresa` (`actions/admin.ts`) chama `tirar_da_empresa` e SÓ DEPOIS do commit
  decide o Auth (ordem banco-antes-do-Auth, travada por `actions/governanca-f70c.test.ts`): a linha de `membros` fica encerrada
  (`encerrado_em`, CHECK `membros_encerrado_inativo`), nunca apagada; as filiais desta empresa saem; o login da conta segue a regra do
  desativar. As recusas (a si mesmo, a plataforma, outra empresa, o último administrador ativo, o já encerrado) vêm do banco; a
  guarda do app dá a frase. A volta é só por convite.
- `papeis.ts` — módulo **isomórfico** (sem `server-only`, sem `node:crypto`, sem Supabase):
  importado por Server Actions, Server Components, componentes `'use client'` e páginas de
  ajuda. `PAPEIS` (o array de cargos) **não é conferido pelo compilador** — esquecer um cargo
  aí não dá erro de tipo; os três `Record` (`PAPEL_ROTULO`, `PAPEL_DESCRICAO`, `FORCA`) são o
  checklist ao acrescentar cargo. `FORCA` usa NÚMERO, não a ordem do enum do Postgres — no
  banco `dev` é o PRIMEIRO label (`add value 'dev' before 'admin'`) e portanto o MENOR na
  comparação de enum: inverter esse sinal aqui é bug clássico.
  **Desde a F69B há DOIS conjuntos de cargo, e confundi-los é bug:** `PAPEIS` (`dev`, `admin`, `operador`, `consulta`) é o cargo
  de **NAVEGAÇÃO** — o que a sessão É e o que a barra, a paleta, o cabeçalho e `/dev` leem; `dev` só a PLATAFORMA tem
  (`papel_na_empresa` o devolve a ela pelo ramo `e_plataforma()`, sem membership). `CARGOS_CONCEDIVEIS` (`admin`, `operador`,
  `consulta`) é o que uma empresa PODE CONCEDER: o seletor de cargo (`CargoEFiliais`), o `papelSchema` do convite e o da edição e o
  `decidirConvite` derivam só dele — nunca de `PAPEIS`. O banco recusa o resto (42501 em `exigir_gestao_de`/`vincular_conta`; o CHECK
  `membros_sem_cargo_dev` em `membros`); a lista aqui dá a mensagem em pt-BR, não a segurança. Um cargo novo entra nos DOIS lugares
  se for concedível, e só em `PAPEIS` (com os três `Record`) se for de navegação. `cargos-concediveis.test.ts` fixa
  `CARGOS_CONCEDIVEIS` = `PAPEIS` sem `'dev'`.
- `acesso.ts` — as guardas de Server Action e a resolução de sessão. Ver abaixo. **Desde a F68 (v1.76.0)** não há
  `getViewerSession` nem o modo `viewer`: `resolverAcessoRelatorio` responde só ao OPERADOR (sem operador, o chamador
  redireciona; quem entra por senha vive na porta pública, não aqui). **Desde a F68B** nenhuma página de
  `(app)/relatorios/**` tem ramo para o visualizador (o `acesso.modo === 'operador'` e os ternários do `ehOperador` saíram): o
  ao vivo de quem entra por senha é `src/app/r/[empresa]/relatorios/(sessao)/[filial]/page.tsx`, pela fonte da porta
  (`src/lib/relatorios/fonte-porta.ts`: só pedidos `ler_*` de `relatorio_publico_dados`, como `anon`, sem pessoa e sem
  pendências) — nunca por `acesso.ts`.
- `porta-rotas.ts` (F68) — módulo-folha **isomórfico** (sem `server-only`, sem Supabase), a fonte única de como se fala da
  porta pública `/r/<slug>/relatorios/**`: `SLUG_EMPRESA_LEGADA` (espelho do slug da WAP na `0152`; o teste o compara),
  `PORTA_COOKIE` (`wap_porta`, o token opaco da sessão — guardado no banco, não é envelope assinado) e o tempo de vida,
  `caminhoDaPorta`/`caminhoDoCookie`/`entradaDaPorta`, `destinoNaPorta` (o `next` pós-senha: só caminho da MESMA empresa,
  qualquer outro vira a entrada), `traduzirDestinoLegado`/`portaDaLegada` (o `next` do 308 de `/relatorios/**` sem operador
  para a porta da WAP), `filialForaDaPorta` e as três mensagens das recusas (`MSG_SENHA_INVALIDA`, `MSG_MUITAS_TENTATIVAS`,
  `MSG_FALHA_AO_CONFERIR_SENHA`). Lido pelo proxy, pelas Server Actions e pelas páginas de `src/app/r/**`.
- `view-cookie.ts` — **REMOVIDO na F68B (v1.77.0)**, com o cookie antigo `wap_view`. O proxy só faz o **308** dos endereços
  antigos (`/relatorios/**` sem operador → a porta da WAP) e NÃO apaga mais cookie nenhum: o órfão morre sozinho e nada o lê.
  `VIEW_SESSION_SECRET` saiu do repositório (`.env.example`, CI, a lista de exemplos da redação; da Vercel, no fechamento da
  F68B — `docs/INVENTARIO-CREDENCIAIS.md`); uma mesa varre `src/`, `scripts/`, `.env.example` e `ci.yml` contra o retorno
  de qualquer um dos três.
- `senha-sessao.ts` — **REMOVIDO na F68** (scrypt + envelope HMAC com `VIEW_SESSION_SECRET`). A senha agora é conferida
  DENTRO do banco (bcrypt, `relatorio_publico_abrir`) e a sessão é uma linha de `sessoes_visualizador`; não recrie hash
  nem assinatura no app.
- `empresa-legada.ts` — `EMPRESA_LEGADA_ID`, o id da WAP (F62): espelho do literal que
  `public.empresa_legada()` devolve (`0152`), e `empresa-legada.test.ts` compara os dois. **Desde a F70 (v1.80.0) o arquivo
  tem SÓ o literal**: `empresaDaOperacao()` (a legada explícita que a F67 pôs como "ponto de injeção") SAIU. A empresa de uma
  operação sem filial é a da SESSÃO — `aut.empresaId` da guarda na Server Action, `empresaDaSessao()` no render
  (`src/lib/empresa/contexto.ts`); com filial, a DA FILIAL (`empresaDaFilial`, `src/lib/escopo/empresa-da-filial.ts`, ou
  `aut.empresaId` de `exigirEscrita*`). `empresa-legada-catraca.test.ts` reprova se `empresaDaOperacao` voltar e conta, por
  arquivo, os usos de `aut.empresaId`/`empresaDaSessao()` e do literal (só scripts, a porta e os testes). O tipo `Insert` do
  `database.ts` exige `empresa_id`: um escritor novo sem empresa não compila.

## `acesso.ts` — o que uma guarda nova precisa respeitar

- **`idOperador()` responde só "existe sessão?"**, nunca "pode fazer isso?" — não enxerga
  cargo, filial nem desativação. Use-o só para obter o autor (`criado_por`/`gerado_por`); a
  autorização é sempre de `exigirPapel`/`exigirAdmin`/`exigirDev`/`exigirEscrita*`.
- **As guardas dão a MENSAGEM em pt-BR, não a segurança.** O RLS é o guarda-costas real
  (recusa em SQLSTATE); a guarda aqui é avaliada ANTES, só para não deixar a pessoa tentar uma
  escrita que o banco vai recusar de qualquer jeito. As duas concordam **por construção**
  porque chamam as mesmas funções do banco (`papel_na_empresa()`/`pode_escrever_filial()` desde a F67) — se
  divergirem, é bug de UMA das duas camadas, nunca "a guarda está certa, o banco está errado".
- **`cargoDoRequest` é memoizada por request** (`cache()` do React) — de propósito, e só ela.
  `lerVinculo`/`pode_escrever_filial()` NUNCA são memoizadas: é a releitura a cada chamada que
  faz a revogação valer no request seguinte (ADR-002 §4). Trocar por `"use cache"` ou
  `unstable_cache` vazaria cargo de um usuário para outro — são cache PERSISTENTE entre
  requisições, isto aqui tem de ser por requisição.
- **`exigirEscritaEm` (lote) não pode ter atalho sem leitura viva para admin/dev.** O RLS não
  grita nesse caminho (o `USING` de UPDATE é filtro de linha, não erro) — um admin desligado no
  meio do request receberia `ok` sem tocar o banco e o UPDATE afetaria 0 linhas SEM SQLSTATE:
  falso sucesso. Por isso até o ramo "admin escreve em qualquer filial" faz UMA chamada a
  `lerVinculo`.
- **Desde a F67 o cargo de navegação é POR EMPRESA, e desde a F70 é o da EMPRESA ESCOLHIDA**: `cargoDoRequest` lê o contexto da
  sessão (`contexto_com_marca` desde a F70B — a `contexto_da_sessao` na F70 —, `src/lib/empresa/contexto.ts`) e devolve o cargo e a empresa da escolhida; as policies não leem mais cargo SEM empresa: a leitura é só o
  recorte da empresa (`empresas_do_membro()`, F72) e a escrita e o `/admin` decidem pelo conjunto (`empresas_de_escrita()` /
  `empresas_de_admin()`, F72B — o piso de cargo saiu das 24 policies, 0254–0257). As três funções sem empresa (`papel_atual()`,
  `e_admin()`, `pode_escrever()`) foram derrubadas na 0258 e nenhum código do app as chamava (a catraca as recusava). Toda RPC que decide por cargo recebe `p_empresa` como 1º argumento,
  sem default — o tipo gerado a exige, e o banco confere a linha, a filial e o alvo (42501, frase pt-BR em
  `src/lib/supabase/erros-do-banco.ts`).
- **O `getOperador` NÃO lê `membros` para saber o cargo (F69B).** O cargo vem do contexto da sessão (desde a F70; antes,
  `papel_na_empresa` na legada), a MESMA fonte das guardas; a membership só é lida para os vínculos de filial de quem não é dev/admin, e as filiais do
  escopo ficam restritas à empresa ESCOLHIDA, e `Operador.empresaId` é ela. A plataforma não tem membership: ler `membros` ali a devolveria como `null` e o
  layout a mandaria para `/login?erro=acesso-desativado` — foi o que fez a contração esperar 12 h depois do deploy.
  `acesso-cargo.test.ts` cobre "plataforma com membership → dev" e "plataforma sem membership → dev".
- **A trava do último administrador conta só o `admin` (F69B, 01/12-5).** `eAdminAtivo` (`validators/admin.ts`) = `papel === 'admin' &&
  ativo` e `idsDeAdminsAtivos` (`queries/admin.ts`) = `.eq('papel', 'admin')`, iguais a `existe_outro_admin_ativo` no banco (as três
  camadas, `ultimo-admin-tres-camadas.test.ts`). A plataforma e o cargo dev NÃO contam; não escreva `'dev'` numa das três.
- **`legada-permanente.ts` (F69B)** — fonte única da catraca da empresa legada no SQL: `CHAMAM_A_LEGADA = []` (nenhuma função de
  `public` CHAMA `empresa_legada()`) e `CARREGAM_O_LITERAL` (as duas permanentes). `legada-no-sql.test.ts` a lê; o espelho em SQL é
  `definer_sem_tenant.sql`. Função nova que precisa da empresa a recebe do alvo ou da sessão, nunca da legada.
- **Cargo NUNCA vem de `raw_user_meta_data`** — o próprio usuário edita esse campo; toda leitura
  de cargo passa por `papel_na_empresa()` (RPC, F67) ou pela tabela `membros` direto (a membership na
  empresa legada, `EMPRESA_LEGADA_ID` de `empresa-legada.ts`), nunca pelo JWT. **Desde a F62
  `profiles.papel`/`ativo` estão CONGELADOS**: ler ou gravar o cargo ali reprova na mesa
  (`src/lib/validators/cargo-em-membros.test.ts`, que varre também o TypeScript) — `profiles`
  responde só o que é da conta (nome, `excluido_em`).

## Migrations que este diretório espelha

`0041` (domínios) · `0061`/`0062` (papéis, `papel_atual`/`pode_escrever_filial`) · `0070`
(piso de leitura por `ativo`) · `0072` (`e_admin`/`e_dev`/`pode_escrever`, dev tratado como
admin) · `0073` (`profiles_guarda_dev`, arquivamento) · `0074` (as cinco RPCs de gestão:
`definir_papel_usuario`/`definir_status_usuario`/`definir_vinculos_usuario`/`apagar_usuario`/
`encerrar_sessoes_usuario`) · `0152`–`0158` (F62: `empresas`/`empresa_legada()`, `membros` e
`membros_guarda_dev`, o vínculo por membership, e a troca de todo leitor do cargo) · `0185`–`0193` (F67: o cargo
POR EMPRESA — `papel_na_empresa`/`e_admin_na`/`e_dev_na`/`pode_escrever_na`/`pode_escrever_unidade` —, o piso pelo cargo
mais forte, as cinco RPCs de gestão com `p_empresa`, e a função `e_dev` removida) · `0218`–`0223` (F69: a identidade por empresa — `empresa_dominios` e `email_casa_dominio`, as leituras `conta_por_email`/`contas_da_empresa`/`senhas_acesso_da_empresa`, `vincular_conta`/`definir_situacao_na_empresa`/`conferir_troca_de_email`, `perfis_de_colegas` e a policy de `profiles`, o `handle_new_user` em duas etapas `0222`/`0223`) · `0224`–`0230` (F69B: a plataforma fora de `membros` — `e_plataforma()` sem membership, o ramo da plataforma no piso e nos quatro conjuntos, o nome dela em `perfis_de_colegas`, a trava só do `admin`, o cargo dev fora da gestão por empresa, a observabilidade sem a legada, e a contração com o CHECK `membros_sem_cargo_dev` e os dois gatilhos) · `0231`–`0234` (F70: `contexto_da_sessao` — a empresa da sessão, o banco escolhe e o cookie só seleciona —, os cinco índices de lista por empresa e o `filial_id` em três views) · `0242`–`0247` (F70C: a governança na tela — o vínculo encerrado `membros.encerrado_em`, a recusa do encerrado em `exigir_gestao_de`, a lista e a escrita de domínios por tela com trilha, `tirar_da_empresa` e o reconvite que reabre, o login desejado e a 14ª checagem, a lista das contas da plataforma e o conjunto do rótulo) · `0213`–`0217` (F68B: o ao vivo pela porta — três auxiliares de leitura, os 25 pedidos `ler_*` e a contração de
`registrar_tentativa_senha`/`senha_tentativas`) · `0208`–`0212` (F68: a porta pública por empresa — `sessoes_visualizador`, `porta_tentativas` e as
duas funções de `anon`, `relatorio_publico_abrir`/`relatorio_publico_dados` — e a gestão das senhas de acesso por empresa,
por função do banco) · `0249`–`0253` (F72: o piso `papel_atual() is not null` sai das 19 policies de leitura, que ficam só com o recorte da empresa) · `0254`–`0258` (F72B: o piso de cargo sai das 24 policies de escrita e de `/admin`, que ficam só com o conjunto, e a 0258 derruba `papel_atual()`/`e_admin()`/`pode_escrever()`). Porquê e
como funciona por baixo: ADR-002 §13 (cargo dev), §14 (zona destrutiva), §15 (o cargo por
empresa) §17 (o cargo por empresa nas funções, F67) §20 (a porta pública, F68) §22 (a identidade por empresa, F69) §23 (a plataforma fora de `membros`, F69B) §24 (a empresa da sessão, F70), §25 (a cara da empresa, F70B) e §26 (a governança na tela, F70C) — não repita aqui, edite lá se o comportamento mudar.

## Página fora daqui que este modelo também rege

`src/app/auth/confirm/page.tsx` não fica em `src/lib/auth/` (este arquivo não carrega ao
editá-la), mas a regra dela já está como comentário no topo do próprio arquivo: `verifyOtp` só
roda no clique (Server Action `confirmarAcesso`), nunca no carregamento — prévia de link
(WhatsApp/Teams/Outlook) ou scanner de segurança fazem GET e queimariam o token único antes.
