# Fatos para a prosa nova da ajuda — F71 (09/12-6): "Tirar da empresa" e aba "Domínios"

Leitura do código de 09/12/2026, branch f71-documentos-alcancam-o-sistema. Caminhos relativos à raiz do repositório.
Nada foi editado. Frases sem fonte: nenhuma (o que não consegui provar está em PENDENCIA no fim).

## (a) "Tirar da empresa"

### Onde aparece e quem vê
- Componente `src/components/admin/usuarios/tirar-da-empresa.tsx` (exporta `TirarDaEmpresa`). Montado em `src/components/admin/usuarios/usuarios-tabela.tsx:285-288`, na coluna de ações da linha, DEPOIS de `EditarUsuarioDialog` (:267) e de `StatusUsuarioAcoes` (Desativar/Reativar, :277) e ANTES de `GerarLinkAcesso` (:295).
- Rótulo do botão (literal): `Tirar da empresa` — `tirar-da-empresa.tsx:62`. Botão `variant="outline" size="sm"`.
- Condição de montagem: `!eVoceMesmo && !bloqueio` — `usuarios-tabela.tsx:286`. Ou seja: NÃO existe (nem desligado) na própria linha de quem está logado, e NÃO existe na linha de conta do suporte do sistema (`bloqueio = eDev(u.papel) ? 'Conta do suporte do sistema' : null`, `usuarios-tabela.tsx:39` e `:192`). Diferente de Desativar/Reativar, que nesses casos aparece desligado.
- Quem alcança a tela: layout de Administração só deixa passar quem `eAdmin(papel)` (admin OU dev), senão redireciona para `/` — `src/app/(app)/admin/layout.tsx:20-26`. A action `tirarDaEmpresa` usa `exigirAdmin` (`src/lib/actions/admin.ts:775-780`), cuja frase de recusa é `Esta ação é restrita a administradores.` (`src/lib/auth/acesso.ts:64-65`, `MSG_SO_ADMIN`). Cargo (rótulos, `src/lib/auth/papeis.ts:60-65`): Desenvolvedor, Administrador, Operador, Consulta. Operador e Consulta não abrem a Administração.
- A decisão verdadeira é do banco: a RPC `tirar_da_empresa` é `security definer`, EXECUTE só para `authenticated`, e chama `exigir_gestao_de` primeiro — `supabase/migrations/0245_tirar_e_reconvite.sql:28-74`.

### Texto literal do diálogo de confirmação (`tirar-da-empresa.tsx`)
- Título (`:74`): `Tirar {nome} da empresa?` (o nome da pessoa entra no lugar de `{nome}`).
- Descrição (`:76-78`): "Ela sai da lista de usuários e perde o acesso a esta empresa. O nome dela continua no histórico. Se ela não tiver acesso ativo em outra empresa, o login fica bloqueado. Para trazê-la de volta, use "Convidar usuário"."
- Botões: `Cancelar` (variant ghost, `:82-84`) e `Tirar da empresa` (destructive, `:85-87`); durante o envio o segundo mostra `Tirando…`. Foco inicial no Cancelar (`:68-71`), então o Enter não confirma.

### O que acontece (RPC `tirar_da_empresa`, 0245:28-67, e action `admin.ts:775-826`)
Ordem na RPC: (1) guarda comum `exigir_gestao_de` ANTES de qualquer efeito; (2) trava por conta; (3) recusa se é o último administrador ativo; (4) remove as filiais de escrita DESTA empresa (`definir_vinculos_usuario(...,'{}')`); (5) encerra o vínculo: `membros.ativo=false, encerrado_em=now()`; (6) calcula se a conta ainda tem vínculo ativo em alguma empresa.
- A linha some da lista de usuários? SIM. `listarUsuarios` filtra `.is('encerrado_em', null)` — `src/lib/queries/admin.ts:44-47` e `:50` (comentário em :45-47). A linha de `membros` NÃO é apagada, só encerrada (0245:59-62; `admin.ts:767-774`).
- O nome fica no histórico? SIM: a linha fica "para o nome seguir no Quem fez" (0245 comentário :70-71; `admin.ts` comentário em :767-774; texto do diálogo `:76`). Nada do que a pessoa registrou muda.
- Filiais de escrita: saem (as desta empresa) — 0245:56-58; `tirar-da-empresa.tsx:19` (comentário).
- Login bloqueado? Segue a regra do Desativar, pela resposta do banco: `decidirLoginNoAuth('desativou', ...)` e `aplicarLoginNoAuth` (`admin.ts:~801-805`). Bloqueia SÓ se a conta ficou sem vínculo ativo em empresa nenhuma; se tem acesso ativo em outra empresa, o login da conta continua liberado (diálogo `tirar-da-empresa.tsx:77`; aviso em `admin.ts:~816-822`).
- Efeito imediato: o aviso de falha do login diz "efeito imediato: ela não lê nem escreve mais nada aqui" — `admin.ts:~762` (frase de `avisoLoginSemConfirmacao('tirou')`).
- Como volta: SÓ por convite. O convite REABRE A MESMA LINHA, ativa, com o cargo e as filiais do convite (`vincular_conta` recriada na 0245, comentário em :160 e `comment on function` em :190; `src/lib/auth/convite.ts:122-128`, `src/lib/auth/CLAUDE.md:27`). Caminho na tela: "Convidar usuário" com o MESMO e-mail. Para quem tem conta só aqui, o convite devolve o link (`vincular-e-link`); para quem tem acesso em outra empresa, não há link (`vincular-sem-link`). Frases do resultado: `MSG_VINCULADO_SEM_LINK` = "Esta pessoa já tem conta no sistema: o acesso a esta empresa foi liberado com o cargo escolhido. Ela entra com a senha que já usa — nenhum link foi gerado." (`convite.ts:91-92`), título do diálogo "Acesso liberado — nenhum link" (`convidar-usuario-dialog.tsx:165`).
- "Reativar" NÃO traz de volta quem foi tirado: o banco recusa (migration 0243; frase em `src/lib/actions/erros.ts:493-495`): `Esta pessoa foi tirada desta empresa. Para trazê-la de volta, use "Convidar usuário".` (Na prática o botão nem existe, pois a linha some da lista.)
- Se o convite for para um e-mail cujo domínio a empresa deixou de aceitar, ouve a recusa do domínio (`convite.ts:122-125`; `decidirConvite` :140-142).

### Mensagens
- Sucesso (literal): `Pessoa tirada da empresa.` — `tirar-da-empresa.tsx:47` (toast de sucesso).
- Sucesso com aviso (conta continua liberada porque tem outra empresa): `A pessoa foi tirada desta empresa e não aparece mais na lista. Ela ainda tem acesso a outra empresa do sistema, então o login da conta continua liberado.` — `admin.ts:~818-820`.
- Sucesso com aviso (login não confirmado): `A pessoa foi tirada desta empresa (efeito imediato: ela não lê nem escreve mais nada aqui), mas não foi possível confirmar o bloqueio de login da conta. Avise o suporte do sistema para conferir.` — `admin.ts:~761-763`.
- Falha de rede: `Não foi possível tirar da empresa — o acesso continua como estava. Verifique sua conexão e tente de novo.` — `tirar-da-empresa.tsx:51-53`.
- Recusas do banco, com a frase da tela (`src/lib/actions/erros.ts`):
  - último administrador ativo da empresa (`:269-272`): `Este é o último administrador ativo desta empresa. Promova outra pessoa antes de tirar este acesso.` (a plataforma não conta nessa regra: 0245:44-47.)
  - o próprio acesso (`erros.ts:262-264`): `Você não pode fazer isso com o seu próprio acesso. Peça a outro administrador.`
  - já encerrado (`erros.ts:493-495`, acima).
  - conta do suporte do sistema e outra empresa: a guarda comum recusa (`exigir_gestao_de`, comentário 0245:8-9 e :36-38); na tela o botão nem aparece nessa linha.

### O que aparece na Auditoria
- Verbo gravado: `usuario_tirado`, rótulo `Usuário tirado da empresa` — `src/lib/auditoria.ts:64` (lista `ACOES_ADMIN`) e `:99` (`ACAO_ROTULO`). Gravado pela action DEPOIS do commit e do Auth, na empresa alvo, com detalhe `{ papel, filiais, login_no_auth }` — `admin.ts:~807-813`. Ordem banco → Auth → trilha travada por `src/lib/actions/governanca-f70c.test.ts:47-57`.
- O mesmo vocabulário traz `Domínio acrescentado` (`auditoria.ts:100`, verbo `dominio_acrescentado`) e `Domínio retirado` (`auditoria.ts:101`, `dominio_retirado`); estes dois são gravados dentro da RPC, na mesma transação (`auditoria.ts:61-63`; `admin.ts` comentário ~:826-829).

### Diferença exata para Desativar / Reativar
Componente: `src/components/admin/usuarios/status-usuario-acoes.tsx`.
- Rótulos literais: botão `Desativar` (:121, variant outline) com diálogo `Desativar o acesso de {nome}?` (:133); botão `Reativar` (:106, secondary; durante o envio `Reativando…`); confirmação do desativar com botão `Desativar` / `Desativando…` (:160). Toast de sucesso: `Acesso desativado.` / `Acesso reativado.` (:63).
- Desativar: a pessoa PERMANECE na lista, com a situação `Desativado` (`usuarios-tabela.tsx:230`); mantém cargo e filiais gravados; perde a escrita no carregamento seguinte e o acesso a esta empresa; login bloqueado só se não tiver outra empresa ativa. "Reativar" é um clique, sem confirmação, e restaura com o cargo e as filiais gravados (`status-usuario-acoes.tsx:97-109`; ajuda atual `usuarios-e-senhas.ts:162-163`). Descrição do diálogo: `status-usuario-acoes.tsx:135-141`.
- Tirar da empresa: a pessoa SAI da lista; as filiais de escrita são REMOVIDAS (o Desativar as mantém); o nome continua no "Quem fez"; só volta por convite novo (cargo e filiais do convite, não os antigos). Não existe "Reativar" para quem foi tirado.
- Igual nos dois: efeito imediato; regra de login (bloqueia só sem outra empresa ativa); o histórico fica intacto; recusa na própria linha (Desativar: botão desligado com a dica `Você não pode desativar o seu próprio acesso.`, `status-usuario-acoes.tsx:118-119`; Tirar: o botão nem é montado) e no último administrador ativo; ambos pedem confirmação com foco no Cancelar (Reativar não pede).
- Observação de tela para a prosa: a linha de um desativado com login liberado mostra `Login liberado: a conta tem acesso ativo em outra empresa.` (`usuarios-tabela.tsx:251-254`).

## (b) A aba "Domínios"

- Rota: a MESMA `/admin/usuarios`, parâmetro `?aba=dominios` — `src/components/admin/usuarios/abas-usuarios.tsx:15` (`ABA_DOMINIOS = 'dominios'`) e `:26-28`; leitura do parâmetro em `src/app/(app)/admin/usuarios/page.tsx:58-59`. Não é rota nova (por isso não mexe na matriz do registry: comentário `abas-usuarios.tsx:8-12`).
- As três abas, rótulos literais (`abas-usuarios.tsx:19-29`): `Usuários`, `Auditoria`, `Domínios` (ordem: Usuários, Auditoria, Domínios). `aria-label` da navegação: `Seções de usuários` (:33). A ajuda de hoje diz "duas abas" — está desatualizado (`usuarios-e-senhas.ts:253`).
- Quem vê a aba: quem abre a Administração (layout `admin/layout.tsx:20-26`; leitura por `dominios_da_empresa`, guardada ao administrador DA empresa, a plataforma passa — 0244:7 e :45).
- Quem acrescenta/retira: SÓ o suporte do sistema (cargo Desenvolvedor, `eDev`). `page.tsx:171`: `podeGerir={eDev(euPapel)}`. Actions `acrescentarDominio` e `retirarDominio` usam `exigirDev` (`admin.ts:~830-832`, `~848-850`), cuja frase de recusa é `Esta ação é restrita ao cargo Desenvolvedor.` (`acesso.ts:69-70`). O banco recusa de novo: RPCs `acrescentar_dominio_da_empresa`/`retirar_dominio_da_empresa` só para `e_plataforma()` (0244:15-16, :73), com a frase `Só o suporte do sistema muda os domínios de uma empresa.` (`erros.ts:497-499`). O administrador da empresa só VÊ a lista.
- Textos da tela (`src/components/admin/usuarios/dominios-da-empresa.tsx`):
  - Abertura (`:89-91`): "Esta é a lista de e-mails aceitos no convite desta empresa. Só o suporte do sistema acrescenta ou retira domínios."
  - Lista com `aria-label` `Domínios de e-mail aceitos` (`:99`); cada domínio na forma `@empresa.com.br`.
  - Sem domínio: `Esta empresa ainda não tem domínio aceito.` (`:95`).
  - Falha de leitura: `Não foi possível ler os domínios de e-mail aceitos por esta empresa agora. Recarregue a página.` (`page.tsx:147-148`).
  - Só para o suporte do sistema: campo `Novo domínio` com exemplo `@empresa.com.br` (`:130-133`), botão `Acrescentar` (`Gravando…` durante o envio, `:141`), e em cada linha o botão `Retirar` (`:112`).
  - Diálogo de retirar (`:160-171`): título `Retirar {domínio} da lista?`; descrição "Quem já tem acesso continua entrando. Os próximos convites, e os links de acesso gerados por esta empresa, deixam de aceitar esse domínio."; botões `Cancelar` e `Retirar` (`Retirando…`).
  - Toasts: `Domínio acrescentado.` (:56) e `Domínio retirado.` (:78); mensagem de estado `Domínio {x} acrescentado.` / `Domínio {x} retirado.` (:55, :77). Falhas de rede: `Não foi possível acrescentar o domínio — nada foi mudado. Tente de novo.` (:60) e `Não foi possível retirar o domínio — a lista continua a mesma. Tente de novo.` (:82).
- Recusas do banco com frase (`erros.ts:497-520`): `Este domínio já é aceito por esta empresa.`; `Domínio inválido: use só letras minúsculas, números, hífen e ponto, como @empresa.com.br.`; `Este domínio não está na lista desta empresa. Recarregue a página.`; `Esta empresa ficaria sem nenhum domínio aceito: acrescente outro antes de retirar este.` (o ÚLTIMO domínio não sai: 0244:19). O banco normaliza (minúsculas, o "@" na frente) — 0244:16-17 e `dominioSchema` em `src/lib/validators/admin.ts:94-98`.
- O que muda no convite: o convite valida o e-mail pela lista DA EMPRESA da sessão, lida do banco (não mais um retrato fixo):
  - Tela: `page.tsx:100-104` lê `dominiosDaEmpresa(empresa)` e passa por prop a `ConvidarUsuarioDialog` (`:115`); texto do diálogo "Só e-mails {lista} são aceitos." (`convidar-usuario-dialog.tsx:238`), erro do campo `O e-mail precisa terminar com {lista}` (`src/lib/auth/dominios-texto.ts:35`), exemplo do campo = `nome` + primeiro domínio (`dominios-texto.ts:45`). Falhou a leitura: o botão de convite não aparece e a tela mostra a frase de falha (`page.tsx:114-118`).
  - Action: `convidarUsuario` lê `dominiosDaEmpresa(aut.empresaId)` (`admin.ts:143-153`) e recusa com `Só e-mails {lista} podem ser convidados.` (`dominios-texto.ts:32`; `admin.ts:254`). O mesmo vale para "Gerar novo link de acesso" (`admin.ts:431-437`).
  - Empresa sem domínio nenhum: todo e-mail é recusado com `Esta empresa ainda não tem domínio de e-mail aceito. Peça ao suporte do sistema para acrescentar.` (`dominios-texto.ts:41-42`; usada no diálogo `convidar-usuario-dialog.tsx:235`).
  - Casamento: sufixo exato COM o "@" (`dominios-texto.ts:21-29`): `@stefanini.com` não aceita `alguem@fake-stefanini.com`; subdomínio só entra se estiver na lista.
  - O banco continua a garantia (22023): `src/lib/auth/CLAUDE.md` (trecho do `dominios-texto`).
  - Retirar um domínio NÃO derruba quem já entrou (texto do diálogo acima).
- Troca de e-mail (só suporte do sistema, "⋯" › `Alterar e-mail de login…`, `acoes-dev.tsx:85-87`): o e-mail novo confere pela lista DA EMPRESA ESCOLHIDA, lida do banco — `src/lib/actions/dev.ts:~70-80` (`criarAlterarEmailUsuarioSchema(dominios)`) e RPC `conferir_troca_de_email` (`dev.ts:88-92`). Texto do diálogo `Alterar o e-mail de {nome}` (`alterar-email-dialog.tsx:~120`): "O e-mail precisa ser de domínio corporativo — só {lista} são aceitos."; sem lista: `Esta empresa ainda não tem domínio de e-mail aceito. Peça ao suporte do sistema para acrescentar.`; falha de leitura: `Não foi possível ler os domínios de e-mail aceitos por esta empresa agora. Recarregue a página.`
- Versão no ar (registro de versões, `src/lib/versoes/registry.ts:~28-34`, F70C): título "Tirar alguém da empresa e os domínios de e-mail de cada empresa"; as frases de operador já escritas ali são o tom de referência.

## (c) O texto atual da ajuda sobre isso

Arquivo `src/lib/ajuda/conteudo/usuarios-e-senhas.ts` (381 linhas; slug `usuarios-e-senhas`, título "Operadores e senhas de acesso", categoria `fazer`, `legado: ['admin','acesso']`, 10+ `termos` de busca nas linhas 25-52). Importa `DOMINIOS_TEXTO` de `@/lib/auth/dominios-email` (linha 1: o espelho FIXO da WAP).
Seções (blocos `titulo`, com `id` de âncora), em ordem:
1. (sem título, linhas 55-69) parágrafo "Há duas coisas diferentes aqui…" (usa `DOMINIOS_TEXTO` na l.57), nota "Use o convite quando…" (l.61) e lista "Antes de convidar / Antes de criar uma senha".
2. `usuarios-cargos` — "Escolher o cargo" (l.71-88).
3. `usuarios-convidar` — "Convidar uma pessoa" (l.90-107); passo da l.97 repete `DOMINIOS_TEXTO` duas vezes.
4. `usuarios-ativar` — "O primeiro acesso de quem foi convidado" (l.109-130).
5. `usuarios-editar` — "Mudar o cargo ou as filiais de alguém" (l.132-148).
6. `usuarios-desativar` — "Desativar e reativar quem saiu (ou voltou)" (l.150-166); passos titulados "Desativar o acesso de alguém que saiu". O primeiro passo (l.159) diz "use "Desativar"… É o caminho para quem saiu da equipe, trocou de função ou está afastado — não apague a conta." Passo l.161 descreve o efeito imediato e a exceção de outra empresa. Passo l.162: a linha continua na tabela como "Desativado". Passo l.163: "Reativar". Passo l.164: não desativa a si mesmo / último administrador.
7. `usuarios-dev` — "As três ações que só o cargo Desenvolvedor tem" (l.168-214): parágrafo l.175 ("⋯", grupo "Gestão avançada", "Alterar e-mail de login…", "Encerrar sessões abertas…", "Apagar conta…"); passos "Alterar o e-mail de login de uma conta" (l.178-187, l.183 usa `DOMINIOS_TEXTO` duas vezes), "Apagar uma conta de vez" (l.189-199; l.197 "Na dúvida, DESATIVE"), "Encerrar as sessões abertas de alguém" (l.201-210); nota l.213 sobre contas do suporte.
8. `usuarios-reenvio` — "Quem já tem conta e esqueceu a senha" (l.216-243), com "Gerar novo link" e "Convidar usuário" de novo.
9. `usuarios-auditoria` — "A trilha das ações administrativas" (l.245-259). **Desatualizado**: l.253 "A área de usuários tem duas abas: "Usuários" e "Auditoria"" (hoje são três). L.254 já lista os verbos por derivação.
10. `senhas-criar` (l.261-293) e `senhas-revogar` (l.295-306): senhas de acesso aos relatórios (fora do escopo desta fase).
11. Tabela "O que aparece / O que significa / Como sair" (l.308-369), com `legenda`. **Linha l.327-331**: a linha de `MSG_SO_DEV_APAGA` tem a saída "Para tirar o acesso de quem saiu, use "Desativar" na linha da pessoa: corta o acesso do mesmo jeito e é reversível." — é a frase anterior à F70C que a ordem F71 manda reescrever (distinguir Desativar, reversível pelo "Reativar", de Tirar da empresa, que sai da lista, mantém o nome no histórico e volta pelo convite). NOTA: o arquivo atual tem essa frase na linha 330.
12. `links` (l.371-379): `acesso-e-sessoes#acesso-cargos`, `administracao`, `problemas-import-e-acesso`, `mensagens-de-erro`.
- A Auditoria já documenta os três verbos novos SEM edição: `ACOES_AUDITADAS = ACOES_ADMIN.map(a => ACAO_ROTULO[a].toLowerCase()).join(', ')` (`usuarios-e-senhas.ts:12`) é usada na linha 254 ("Ficam registrados: …"). Portanto "usuário tirado da empresa, domínio acrescentado, domínio retirado" já aparecem no texto. O teste que garante isso: `src/lib/ajuda/conteudo/gestao.test.ts:692-703` (`for (const a of ACOES_ADMIN)` exige o rótulo normalizado na página; também exige as frases "filtro por tipo de ação" e "só recebe linhas novas").
- Outros testes que travam trechos desta página (cuidado ao reescrever): `gestao.test.ts:605-611` (Convidar usuário, Convidar operador, Gerar link, "Convite gerado — copie o link", "NENHUM e-mail é enviado", "não o invalida"), `:615-621`, `:633` (`DOMINIOS_TEXTO`), `:642-665`, `:668-688` (título de passo "Desativar o acesso de alguém que saiu"; rótulos Editar, Cargo e filiais de escrita, Filiais de escrita, Desativar, Reativar, Auditoria; "Você não muda o SEU próprio cargo"; "último administrador ativo"; "Seu acesso foi desativado. Fale com um administrador."; "não apague a conta"; "não apaga nada do histórico"), `:705-712`, `:716-721`. Também `gestao.test.ts:205` (`contem('usuarios-e-senhas', DOMINIOS_TEXTO)`) e `:633` dependem do espelho que a F71 tira: cairão junto.
- Onde mais a ajuda usa `DOMINIOS_TEXTO` (6 arquivos de conteúdo): `acesso-e-sessoes.ts:1,45,127`; `administracao.ts:1,42`; `limites-e-atalhos.ts:5,47`; `mensagens-de-erro.ts:5,457`; `problemas-import-e-acesso.ts:2,126`; `usuarios-e-senhas.ts:1,57,97(2x),183(2x),313`. Testes que importam: `comecar.test.ts`, `gestao.test.ts`, `referencia.test.ts`. O espelho: `src/lib/auth/dominios-email.ts:29-43` (`DOMINIOS_OPERADOR` com 3 domínios da WAP; `DOMINIOS_TEXTO` na l.43).
- Outras frases de ajuda sobre desativar que a prosa nova deve conferir: `administracao.ts:42` ("desativar e reativar…") e `administracao.ts:55` ("Nada aqui se apaga por hábito: filial, motivo, kit, item e USUÁRIO se DESATIVAM…" — conferir com "Tirar da empresa").

## (d) Como a ajuda é escrita

### Formato (`src/lib/ajuda/tipos.ts`)
- Cada página é um arquivo `src/lib/ajuda/conteudo/<slug>.ts` que exporta um objeto `PaginaAjuda` (`tipos.ts:73-85`): `slug`, `titulo`, `resumo`, `categoria` (`'comecar' | 'fazer' | 'consultar' | 'resolver'`, :56), `termos?` (sinônimos só para a busca), `legado?`, `blocos: Bloco[]`.
- Tipos de `Bloco` (`tipos.ts:39-53`): `paragrafo {texto}`, `nota {texto}`, `lista {itens}`, `passos {titulo?, itens}`, `glossario {badge, itens: Verbete[]}`, `movimentacoes`, `titulo {id, texto}` (h2 com âncora: alimenta o sumário e o "?" `/ajuda/<slug>#<id>`), `tabela {colunas, linhas, legenda?}`, `atalhos`, `sintomas {itens:{sintoma, causa, saida[]}}`, `links {itens:{slug, ancora?, texto?}}`.
- Seção nova entra como um novo bloco `titulo` (com `id` único e estável, no estilo `usuarios-xxx`) seguido de `paragrafo`/`passos`/`nota`/`lista`, dentro de `blocos` da página existente, na ordem desejada. Não existe tipo "seção": a seção é o `titulo` + os blocos até o próximo `titulo`. Âncoras são conferidas (`src/lib/ajuda/ancora.ts`, `ancora.test.ts`). Nada de JSX no conteúdo (módulos rodam em Vitest `node`).
- Registry: `src/lib/ajuda/registry.ts:56-97` — o array `PAGINAS` (ordem = sitemap, índice, anterior/próxima, manual imprimível). `usuariosESenhas` está na posição entre `administracao` e `importDeStartup` (:82-84), categoria "Como fazer". Página NOVA exigiria import + entrada no array; esta fase só edita página existente. `SLUGS_RESERVADOS = ['manual']` (:133). Slugs: matriz de rotas em `registry.test.ts:174-175` (`/admin/usuarios` e `/admin/senhas` → `usuarios-e-senhas`); a aba `?aba=dominios` não é rota nova, então não pede linha nova.
- A página é só-servidor (`so-servidor.test.ts`); os únicos módulos de `src/lib/ajuda` que Client Component pode importar são `tipos.ts`, `busca.ts`, `ancora.ts`.

### Regras de `src/lib/ajuda/CLAUDE.md` (todo o arquivo tem 25 linhas)
1. `registry.ts` é sitemap, índice, fonte do manual de uma página e matriz de cobertura de testes ao mesmo tempo: mudar a lista muda os quatro.
2. Só-servidor, com três exceções nomeadas: `tipos.ts`, `busca.ts`, `ancora.ts`. `so-servidor.test.ts` é a guarda.
3. Rota nova em `(app)`: `registry.test.ts` (matriz `COBERTURA`) + `sidebar-nav.tsx` + `paleta-comandos.tsx` + `mapa-das-telas.ts`, no MESMO commit.

### Regras que valem para prosa nova (CLAUDE.md da raiz + `docs/PLANO-AJUDA.md` §5-§10 + testes)
- Idioma e tom: pt-BR de operador, segunda pessoa ("você"), sem jargão de dev (`PLANO-AJUDA.md:291-310`). Teste que reprova (`src/lib/ajuda/registry.test.ts:359-376`) o texto cru das páginas contendo: "Server Action", "Server Component", "RLS", "row-level security", "migration", "trigger do banco", "endpoint", "payload", "jsonb", "PostgREST", "Supabase".
- Rótulos reais da tela, entre aspas, na ordem em que aparecem (`PLANO-AJUDA.md:296-299`). A ajuda copia os rótulos literais — por isso a lista (a) e (b) acima traz o texto exato.
- Zero promessa de futuro: `registry.test.ts:380-384` reprova "em breve", "ainda não é possível", "por enquanto", "está previsto", "será implementado", "próxima fase" (comparação sem acento). `PLANO-AJUDA.md:231-234`: descrever só o comportamento de hoje.
- Modelo de acesso revogado não volta: `registry.test.ts:392-398` reprova "nível único", "não há papéis", "mesmo nível de acesso".
- Dados fictícios: só os patrimônios `WAP0001234` e `WAP0004491` podem aparecer (`registry.test.ts:400-404`); pessoa fictícia "Fulano"; nenhum dado real da WAP (`CLAUDE.md` regra 2; `gestao.test.ts:716-721` já veta "Linhares").
- Sigla: a ajuda hoje está ISENTA da trava `src/lib/identidade/sem-sigla.test.ts` (`ISENTOS`, :40-44); a ordem F71 reverte isso — decisão 09/12-6 manda não usar "WAP" como nome da empresa (exemplos de patrimônio `WAP0001234` continuam). Na prosa nova, escrever "a empresa", "esta empresa", "suporte do sistema" (termo que a tela usa), não "a WAP".
- Regra de ouro de derivação: o que a tela deriva de uma lista fechada não se digita (`usuarios-e-senhas.ts:8-18`): cargos via `PAPEL_ROTULO`/`verbetesCargo`, ações da auditoria via `ACOES_ADMIN`/`ACAO_ROTULO`; lista de domínios NUNCA digitada na página (comentário :14-18). F71: o texto dos domínios aponta para a aba "Domínios" em vez de listar.
- Cada página de "Como fazer" segue a régua (`PLANO-AJUDA.md:293-304`): uma frase de quando usar (e quando não), pré-condições, passos numerados com rótulos reais, o que acontece por trás (efeito em estado/pendência/relatório), erros comuns com a mensagem real e a saída, e `links`.
- Cuidado de busca: o índice de busca usa título + resumo + `termos` + vocabulário de glossário/atalhos/sintomas — NÃO o corpo (`PLANO-AJUDA.md:418-421`); para "tirar da empresa"/"domínios" serem achados, acrescentar em `termos` (arquivo `usuarios-e-senhas.ts:25-52`); há teto de bytes do índice (`indice.test.ts`).
- Manutenção (`PLANO-AJUDA.md:428-446`): mudou fluxo → atualizar a página e o "?" da tela (`LinkAjuda pagina="usuarios-e-senhas"` já está em `page.tsx:68-71`).
- Testes obrigatórios no fim (CLAUDE.md regra 7): `npm run lint`, `npm run build` e a suíte da ajuda (`registry.test.ts`, `gestao.test.ts`, `conteudo.test.ts`, `indice.test.ts`, `so-servidor.test.ts`, `referencia.test.ts`, `comecar.test.ts`) — os de conteúdo travam trechos literais.
- Documento interno de dev (esta ajuda é do operador): a entrada de CHANGELOG/versão (regra 8 do CLAUDE.md) é tarefa de outra frente; o registro da fase F70C em `src/lib/versoes/registry.ts` já diz o mesmo que a prosa deve dizer.

## PENDENCIA (o que não consegui provar nesta leitura)
- Números de linha marcados com "~" (`admin.ts` ~761-826, `alterar-email-dialog.tsx` ~120, `dev.ts` ~70-80) são aproximados: li o trecho com deslocamento; confira no editor antes de citar literal em documento.
- Não abri `supabase/migrations/0243` linha a linha: a frase de "já encerrado" é a de `erros.ts:493-495`; o `exigir_gestao_de` encerrado (22023) está descrito em `0243_gestao_recusa_encerrado.sql:2-8` e `0245:36-38`.
- Não verifiquei por execução (sem app/banco) como o convite aparece na tela para quem foi tirado; descrevi pelo código de `decidirConvite` (`convite.ts:122-175`) e `admin.ts:176-240`.
