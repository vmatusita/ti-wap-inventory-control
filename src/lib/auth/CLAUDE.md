# CLAUDE.md — src/lib/auth/

Carrega quando você lê/edita algo aqui. O **modelo de acesso** (cargos, exceções de escrita,
o que só o dev faz) já está condensado na raiz — regra transversal, porque uma Server Action
em `src/lib/actions/relatorios.ts` precisa dele sem nunca abrir este diretório. Aqui só o que
importa para quem mexe NESTE código: implementação, não a política.

## O que cada arquivo é

- `dominios-email.ts` — lista ÚNICA dos domínios corporativos; o trigger `handle_new_user`
  (migration `0041`) trava o mesmo conjunto no banco. Mudou aqui, muda lá — são duas fontes que
  têm de concordar, sem teste automático hoje (mudança em domínio pede conferência manual dos
  dois lados).
- `papeis.ts` — módulo **isomórfico** (sem `server-only`, sem `node:crypto`, sem Supabase):
  importado por Server Actions, Server Components, componentes `'use client'` e páginas de
  ajuda. `PAPEIS` (o array de cargos) **não é conferido pelo compilador** — esquecer um cargo
  aí não dá erro de tipo; os três `Record` (`PAPEL_ROTULO`, `PAPEL_DESCRICAO`, `FORCA`) são o
  checklist ao acrescentar cargo. `FORCA` usa NÚMERO, não a ordem do enum do Postgres — no
  banco `dev` é o PRIMEIRO label (`add value 'dev' before 'admin'`) e portanto o MENOR na
  comparação de enum: inverter esse sinal aqui é bug clássico.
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
  `public.empresa_legada()` devolve (`0152`), e `empresa-legada.test.ts` compara os dois. **Desde a F67** ele também
  exporta `empresaDaOperacao()` — a empresa que o TS passa às RPCs por empresa quando a operação NÃO tem filial de onde
  tirá-la (o cargo de navegação, a gestão de contas, a mesa, o "tudo" e as linhas da Zona destrutiva). É a legada
  EXPLÍCITA e o **ponto de injeção da F70** (a empresa da sessão). Quando a operação TEM filial, a empresa é a DELA
  (`empresaDaFilial`, `src/lib/escopo/empresa-da-filial.ts`). Cada uso do literal e de `empresaDaOperacao()` é contado,
  arquivo a arquivo, com o destino escrito, por `empresa-legada-catraca.test.ts` — uma ocorrência nova reprova e obriga a
  decidir: a empresa da filial, a da sessão, ou legada de propósito. **Desde a F67C** (o fim do default) ela também é a
  empresa de toda ESCRITA sem pai — item, motivo, tipo, kit, filial, o colaborador sem filial, o relatório consolidado, a
  senha de visualização (destino F68) e as trilhas de conta — e de todo leitor por chave natural sem filial; o tipo
  `Insert` do `database.ts` exige `empresa_id`, então um escritor novo sem empresa não compila.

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
- **Desde a F67 o cargo de navegação é POR EMPRESA**: `cargoDoRequest` chama a RPC `papel_na_empresa` com
  `empresaDaOperacao()`; `papel_atual()` (o piso — o cargo mais forte entre as memberships) é só de policy pareada e
  nenhum código do app o chama (a catraca o recusa). Toda RPC que decide por cargo recebe `p_empresa` como 1º argumento,
  sem default — o tipo gerado a exige, e o banco confere a linha, a filial e o alvo (42501, frase pt-BR em
  `src/lib/supabase/erros-do-banco.ts`).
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
mais forte, as cinco RPCs de gestão com `p_empresa`, e `e_dev()` fora) · `0213`–`0217` (F68B: o ao vivo pela porta — três auxiliares de leitura, os 25 pedidos `ler_*` e a contração de
`registrar_tentativa_senha`/`senha_tentativas`) · `0208`–`0212` (F68: a porta pública por empresa — `sessoes_visualizador`, `porta_tentativas` e as
duas funções de `anon`, `relatorio_publico_abrir`/`relatorio_publico_dados` — e a gestão das senhas de acesso por empresa,
por função do banco). Porquê e
como funciona por baixo: ADR-002 §13 (cargo dev), §14 (zona destrutiva), §15 (o cargo por
empresa) §17 (o cargo por empresa nas funções, F67) e §20 (a porta pública, F68) — não repita aqui, edite lá se o comportamento mudar.

## Página fora daqui que este modelo também rege

`src/app/auth/confirm/page.tsx` não fica em `src/lib/auth/` (este arquivo não carrega ao
editá-la), mas a regra dela já está como comentário no topo do próprio arquivo: `verifyOtp` só
roda no clique (Server Action `confirmarAcesso`), nunca no carregamento — prévia de link
(WhatsApp/Teams/Outlook) ou scanner de segurança fazem GET e queimariam o token único antes.
