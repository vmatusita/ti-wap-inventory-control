# Arquitetura — Estoque TI

Como o sistema está construído hoje e **onde mora cada regra** — o ponto de partida para quem chega ao código. Este documento **não duplica** a especificação: o *o quê* está em [`ESPECIFICACAO.md`](ESPECIFICACAO.md), o *como/quando* em [`PLANEJAMENTO.md`](PLANEJAMENTO.md) e o histórico em [`../CHANGELOG.md`](../CHANGELOG.md). Aqui está o *como está montado*.

## 1. Conceito central: a movimentação é a fonte da verdade

Registra-se **um evento** — a movimentação (saída, devolução, compra, transferência, ajuste…). O resto é **derivado por trigger no Postgres**, nunca digitado duas vezes:

```mermaid
flowchart LR
    M[movimentacao<br/>evento registrado 1x] -->|trigger| A[ativo.status<br/>colaborador, setor, filial]
    M -->|deriva| E[estoque por filial<br/>categoria e status]
    M -->|deriva| R[relatorio ao vivo<br/>+ snapshot semanal]
    L[lancamento_item] -->|trigger de saldo| S[saldo do item<br/>atrelados, falta]
```

Consequências que orientam todo o resto:

- **A UI é a segunda linha, nunca a única.** As regras críticas (máquina de estados, saldos de itens, permissões) vivem no banco (triggers/RPCs). Se a interface tiver bug, o dado não corrompe.
- **Histórico é imutável.** Uma movimentação não se apaga — **estorna-se** (tipo `estorno`, que devolve o ativo ao estado anterior). Toda linha tem autor e data.
- **Leitura é sempre fresca.** Server Components leem o estado derivado a cada request; não há cache de estado de negócio a invalidar.

## 2. Modelo de dados (resumo)

Detalhe completo na spec [§5](ESPECIFICACAO.md) e nas migrations `supabase/migrations/` (fonte da verdade). Tabelas principais:

| Tabela | Papel |
|---|---|
| `ativos` | Um por equipamento com patrimônio. Patrimônio normalizado (`WAP0004491`) + original; **status derivado**; colaborador/setor/filial atuais (derivados); pendência (sem patrimônio/termo). |
| `movimentacoes` | O evento — a fonte da verdade. Tipo, ativo, filial(is), motivo, autor, data, observação. |
| `motivos` · `filiais` | Cadastros de referência (De→Para de vocabulário). A filial é cadastro POR EMPRESA (`filiais.empresa_id`); a WAP, a empresa de origem, tem 6 na medição de 09/12/2026 (PLAN-F71 §1). |
| `itens` · `lancamentos_item` | Acessórios/periféricos/componentes **por quantidade** (sem patrimônio, sem máquina de estados). Saldo/atrelados/falta derivados por trigger. |
| `relatorios_gerados` | Snapshots semanais **imutáveis** (jsonb congelado). "Fim da errata." |
| `senhas_acesso` | Senhas de visualização dos relatórios, POR EMPRESA (`empresa_id`): hash bcrypt gerado e conferido DENTRO do banco desde a F68 (`0208`–`0212`); rótulo; revogáveis. As scrypt de antes da F68 não abrem a porta nova e a tela as lista como formato "antigo" (`0219`). |
| `termos_gerados` | Snapshot jsonb + ponteiro para o `.docx` no Storage privado. |
| `anotacoes` | Notas livres na linha do tempo do ativo. |
| `import_logs` | Auditoria do import de startup (arquivo, hash, correções, contagens). |
| `profiles` | A CONTA de cada pessoa (domínios corporativos da spec §3): nome, e-mail, arquivamento (`excluido_em`). `primeiro_nome` + `sobrenome` vêm da própria pessoa ao aceitar o convite; **`nome` é coluna GERADA** com os dois juntos (`0057`) — é ela que todo o app lê para exibir autoria. `papel`/`ativo` estão **congelados** desde a F62 (o cargo mora em `membros`). |
| `empresas` | A raiz do tenant (F62, `0152`): a WAP é a empresa de origem, com id fixo (`empresa_legada()`), e a única real em produção até a F73B. `slug` com lista fechada de reservados, `razao_social`/`cnpj`, `sigla` (`0237`), `patrimonio_digitos`, `cor_acento`, `config`. A tela a lê pelo contexto da sessão (`contexto_com_marca`, `0238`): o seletor "Empresa" e a marca da moldura (§4, emendas F70 e F70B). |
| `membros` | O CARGO de cada pessoa em cada empresa (F62, `0153`): `papel` + `ativo`, uma linha por (empresa, pessoa) — as empresas em que a pessoa trabalha; três estados (§4.6). A plataforma não é membro (F69B). Escrita só pelas RPCs de gestão; rede do dev em `membros_guarda_dev`. |
| `plataforma_admins` | O retrato das contas de plataforma (F62, `0154`), lido por `e_plataforma()`, que desde a F69B decide só por ele: a plataforma não tem membership. |

## 3. Máquina de estados

16 tipos de movimentação (as 13 originais + `devolucao_fornecedor` da F14, `troca` da F15 e `envio_triagem` da F34); a tabela de transições permitidas é aplicada pelo **trigger** `aplicar_movimentacao` + a função `status_apos_movimentacao`, cuja **definição vigente vem de recriações sucessivas, por função** — `status_apos_movimentacao`: [`0004`](../supabase/migrations/0004_maquina_estados.sql)→`0024`→`0045`→`0047`→⋯→`0109` (última = `0109`); `aplicar_movimentacao`: `0004`→`0023`→`0038`→`0045`→`0047`→`0051`→⋯→`0109` (última = `0109`). Parta sempre da última de **cada uma**, lida por `pg_get_functiondef` no banco — nunca de uma migration antiga (a lição da própria `0047`, repetida na `0109`). Espelho em TypeScript (para o formulário validar antes de bater no banco) na const `TRANSICOES` de [`src/lib/validators/movimentacao.ts`](../src/lib/validators/movimentacao.ts). A tabela canônica está na spec [§4](ESPECIFICACAO.md). *(Emenda F19, 24/07/2026: 13→15 tipos; a localização do espelho — antes apontada para `dominio.ts` — corrigida para `validators/movimentacao.ts`.)* *(Emenda F34, 11/08/2026: 15→16 tipos — a devolução passa a resultar `em_estoque` direto, a triagem vira entrada manual opt-in [`envio_triagem`] e `reserva` passa a valer também sobre `reservado` [a re-reserva]; migrations `0108`/`0109`.)* *(Emenda da reauditoria, passo 4, 21/09/2026 — item AG: o "última = `0109`" acima envelheceu; o corpo monolítico de `aplicar_movimentacao` seguiu até a `0146`, e a [`0150`](../supabase/migrations/0150_movimentacao_decomposta.sql) o **decompôs** numa orquestradora fina — a trava de linha, o snapshot e a atribuição de `new.*` — sobre seis auxiliares nomeadas, sem mudar comportamento. **Quero mudar X → mexo em Y:** uma recusa do estorno, a guarda de identidade no desfazer ou a restauração do ativo → `movimentacao_estornar`; o texto de pendência que o estorno restaura → `movimentacao_pendencia_de_termo_restaurada`; abrir/desfazer pendência de item → `movimentacao_abrir_pendencias_item` / `movimentacao_desfazer_pendencias_item`; ajuste, transição, filial de destino ou o UPDATE do caminho normal → `movimentacao_transicionar`; quem fica com o equipamento → `movimentacao_detentor_sincronizado` (que pergunta a `status_tem_detentor`). A orquestradora só se recria se a ordem das peças mudar. A trava sem banco é `src/lib/validators/movimentacao-uma-porta.test.ts`; a prova de comportamento, `supabase/tests/movimentacao_grade.sql`.)*

> **Dívida conhecida:** a máquina de estados e os vocabulários estão codificados **em duas camadas** (TS ↔ Postgres) mantidas em sincronia manual — ver [`DIVIDA-TECNICA.md`](DIVIDA-TECNICA.md) item D. Ao mudar uma transição, mude nos dois lados.

## 4. Modelo de acesso: duas portas

*(Reescrito em 22/09/2026, na reauditoria de dívida técnica — passo 5, item AF. Até aqui esta seção descrevia o modelo ANTERIOR à F21: nível único, "todo logado é admin", policies `USING (true)`. O modelo mudou nas F21–F24, F37 e F41, e as emendas foram só para o ADR-002; esta seção ficou parada em 09/07/2026.)*

Decisão e trade-offs originais em [`ADR-001-rls-por-filial.md`](ADR-001-rls-por-filial.md);
emendas do modelo vigente em [`ADR-002-papeis-e-permissoes.md`](ADR-002-papeis-e-permissoes.md)
§13 (cargo `dev`), §14 (zona destrutiva), §15 (o cargo por empresa, F62), §16 (o recorte nas policies, F66) e §17 (o
cargo POR EMPRESA nas funções e nas destrutivas, F67); regra na spec [§3](ESPECIFICACAO.md).

*(Emenda F67, 13/11/2026: desde a F67 a hierarquia é POR EMPRESA — `papel_na_empresa(p)` —, e o cargo "sem empresa"
(`papel_atual()`) é só o PISO de policy, pareado com o recorte do mesmo cargo. As subseções abaixo foram atualizadas.)*

*(Emenda F70, 07/12/2026 — a empresa da SESSÃO, ADR-002 §24: quem alcança mais de uma empresa trabalha em UMA por vez, a
escolhida. O banco decide qual é (`contexto_da_sessao`, `0231`, trocada depois por `contexto_com_marca`, `0238`; a primeira foi dropada na `0241`); o cookie `empresa_escolhida` só seleciona. A tela lê só a
escolhida (a vista e o recorte), a escrita sem filial nasce nela (com a conferência da empresa do render), e a escrita com
filial nasce na empresa da filial. O cargo de navegação é o da escolhida. O seletor "Empresa" aparece com 2 ou mais.)*

*(Emenda F70B, 08/12/2026 — a cara da empresa, ADR-002 §25: a identidade por empresa é DADO da linha de `empresas` — `sigla`
(`0237`), `cor_acento` e `patrimonio_digitos` (`0152`) — e chega ao app pela `contexto_com_marca` (`0238`), que faz a mesma escolha
da `contexto_da_sessao` e devolve, em cada empresa alcançável, a marca, a régua e o `emite_termo` DELA. A marca descreve, nunca
autoriza: nenhuma guarda ou policy a lê. A cor veste só a moldura (o topo, o menu do usuário, a barra de progresso, o chip e o
cabeçalho da porta), e só depois de passar por `derivarCoresDaMarca`, que garante o contraste no hex final; o nome do sistema e o
crédito são do produto; as telas sem sessão ficam com a WAP até a F73B, e a porta `/r/<empresa>` mostra a marca do endereço pelo
pedido `marca` (`0239`). O botão "Gerar termo" some para a empresa sem modelo. Mudar a sigla, a cor ou a régua é migration.)*

*(Emenda F70C, 09/12/2026 — a governança na tela, ADR-002 §26: o vínculo de uma pessoa com a empresa ganha um terceiro estado,
**encerrado** (`membros.encerrado_em`, `0242`; subseção 4.6), alcançado por "Tirar da empresa" e desfeito só por um convite novo.
Os domínios que a empresa aceita passam a ser lidos pelo administrador dela e escritos só pela plataforma, na aba "Domínios" de
Administração › Usuários; o convite e a troca de e-mail validam pela lista da empresa. O Auth é reconciliado com o banco depois de
cada escrita (`login-desejado.ts`), e o `/dev` ganha a lista das contas do suporte do sistema e a 14ª checagem, fora do alarme.)*

*(Emenda F71, 09/12/2026 — os documentos alcançam o sistema: o §2, o §4.1 e o §4.5 passam a descrever o que existe hoje — filial por empresa, senha de acesso em bcrypt dentro do banco, a porta pública `/r/<slug>` sem client administrativo, o cargo `dev` como o da plataforma —, as checagens do `/dev` são 13 mais a 14ª de diagnóstico, e o §10 ganha as linhas de "quem vê cada versão" e de "escrever na ajuda sobre a empresa".)*

*(Emenda F72, 10/12/2026 — a revogação do piso de leitura: as 19 policies de leitura do acervo e dos cadastros (`0249`–`0253`) decidem só pelo recorte da empresa; o termo `papel_atual() is not null` saiu delas, e nenhuma policy de `public` ou de `storage` cita `papel_atual()`. A frase "só o PISO de policy" da emenda F67 acima é a história: valeu até a F72. O §4.1 e o §4.2 descrevem o estado de hoje.)*

*(Emenda F72B, 10/12/2026 — os pisos de cargo saem e o cargo sem empresa acaba: as 24 policies de escrita e de `/admin` que ainda pareavam o conjunto da empresa com um piso (`e_admin()` ou `pode_escrever()`) decidem só pelo conjunto do cargo — 20 por `empresas_de_admin()` e 4 por `empresas_de_escrita()` —, em quatro lotes de `alter policy` (`0254`–`0257`, aditivos); a `0258` dropa `e_admin()`, `pode_escrever()` e `papel_atual()`. Nenhuma policy as cita e elas não existem mais; o cargo no banco é só por empresa. As frases "só vive dentro de `e_admin()` e `pode_escrever()`" e "os 24 pisos de CARGO" que o §4.2 trazia desde a F72 são a história: saíram do §4.2 nesta emenda (o texto de antes está na tag `v1.84.0`). O §4.1 e o §4.2 descrevem o estado de hoje.)*

### 4.1 Login — três cargos por empresa e o dev da plataforma

Conta Supabase restrita aos domínios que a EMPRESA aceita: a lista é DADO dela (tabela `empresa_dominios`, lida por `dominios_da_empresa` e mudada só pela plataforma, na aba "Domínios" de Administração › Usuários — F70C; o trigger `handle_new_user`, migration `0041`, lê a tabela desde a `0222`). Não há espelho TypeScript da lista: saiu na F71, e `espelho-dominios.test.ts` segura a ausência. O seed da WAP vive na `0218`, e o D1 de `dominios_login.sql` o confere. **`admin ⊃ operador ⊃ consulta`** é a hierarquia que uma EMPRESA concede (`CARGOS_CONCEDIVEIS`, `src/lib/auth/papeis.ts`); o `dev` é o cargo da PLATAFORMA — vale em toda empresa e não tem membership (F69B, migrations `0224`–`0230`; CHECK `membros_sem_cargo_dev`). O enum `papel_usuario` (migrations `0061`/`0071`) guarda os quatro valores — `dev` entrou na F22 sobre o modelo de 3 cargos da F21. **Desde a F62 (22/09/2026) o cargo mora em `membros`** (`empresa_id`, `profile_id`, `papel`, `ativo` — uma linha por empresa em que a pessoa trabalha); `profiles.papel`/`ativo` estão **congelados** (legado, rede de reversão) e `profiles` guarda o que é da conta: nome, e-mail, arquivamento.

- **Leitura pelo recorte da empresa:** quem está logado e ATIVO lê o acervo da SUA empresa (a plataforma lê o de todas) — e
  **desde a F66 (24/09/2026) "o acervo" é o da EMPRESA dele:** toda policy de tabela com `empresa_id` cita o termo
  `empresa_id = any (array (select public.<fn>()))` da classe dela (MATRIZ R-ACC-108). **Desde a F72 (10/12/2026) esse termo é
  tudo o que as 19 policies de leitura dizem** (`0249`–`0253`, na forma `empresas_do_membro()`): o antigo piso
  `papel_atual() is not null` saiu delas e é história — vigorou da `0070` (F21) à F72. Nada se perdeu, porque o recorte já só
  devolve empresa a quem tem membership ativa e perfil vivo (ou à plataforma): o mesmo filtro de que o piso era a segunda cópia
  (MATRIZ, emenda F72).
  Membership desativada (`membros.ativo = false` desde a F62; antes `profiles.ativo`) **ou**
  perfil arquivado (`profiles.excluido_em`, migration `0073`) não lê nem escreve (migrations `0070`/`0073`). Desativar vale no
  **request seguinte**, para leitura E escrita.
- **Escrita, por cargo:** dev e admin escrevem em todas as filiais DA EMPRESA (F67: a empresa da filial é testada antes
  do cargo) e são os únicos que alcançam `/admin/**` e o import de startup; operador escreve só nas filiais vinculadas
  (`operador_filiais` — desde a F62, o vínculo é da MEMBERSHIP: `membro_id`/`empresa_id`, com FKs
  compostas que recusam membership ou filial de outra empresa); consulta não escreve nada.
- **Duas exceções, e só duas:** `colaboradores` (F37) e `itens` (F41) são os únicos cadastros
  em que o operador **insere** (policy pelo conjunto `empresas_de_escrita()`, guarda `exigirPapel(…,
  'operador')`) — ele cadastra a pessoa e o acessório inline no meio da movimentação, e exigir
  admin ali quebraria o fluxo na mão dele. Editar, desativar e apagar continuam do admin (`empresas_de_admin()`) nos
  dois. Contraste deliberado com `tipos_item` (`0114`), que segue do admin no INSERT: tipo é
  vocabulário administrado; pessoa e item são cadastro operacional que nasce no fluxo. Cadastro
  de pessoa não é matéria de filial (o `filial_id` é atributo, não escopo de escrita) — por
  isso `exigirEscritaEm` não entra nesse caminho.

### 4.2 As funções do banco e o que cada uma decide

- **O cargo POR EMPRESA (F67, `0185`)** — `papel_na_empresa(p_empresa)` é a fonte única do cargo de quem pede NAQUELA
  empresa (empresa nula → `null`; membership ativa e conta viva; a plataforma, `e_plataforma()`, responde `dev` em toda
  empresa que existe — "dev sou só eu", decisão 13/11-1). `e_admin_na(p)` (admin OU dev), `e_dev_na(p)` e
  `pode_escrever_na(p)` derivam dela. `pode_escrever_unidade(p_empresa, p_filial)` testa **a empresa da filial antes do
  cargo** e fecha com argumento nulo; é a primitiva das RPCs que escrevem por filial. É por estas que as `security definer`
  decidem (a asserção 4 de `definer_sem_tenant.sql` exige uma delas no corpo).
- **O cargo sem empresa acabou (F72B, `0254`–`0258`).** `papel_atual()` (`0061`/`0062`; a ponte da `0158`; o PISO de policy da
  F67, `0188`, à F72, e depois dela só dentro de `e_admin()` e `pode_escrever()`), `e_admin()` e `pode_escrever()` (`0072`) **não existem
  mais**: as 24 policies que ainda as citavam, pareadas com o conjunto da empresa, passaram a decidir só pelo conjunto do cargo
  (`empresas_de_admin()` nas 20 de admin, `empresas_de_escrita()` nas 4 de escrita; em `pendencias_item admin reabre` ficam o
  conjunto, o par `unidades_de_escrita()` e o status), e a `0258` dropou as três (sem `if exists`, sem `cascade`). Nenhuma policy de
  `public` ou de `storage` cita nenhuma delas, e o gate `db:types:diff` passou de 133 para 130 funções. O espelho do app,
  `eAdmin`/`podeEscrever` de `src/lib/auth/papeis.ts`, **fica**: é do app, sobre o cargo da empresa do contexto da sessão. Os
  comentários dentro do corpo de `guarda_acervo`, `membros_guarda_dev` e `profiles_guarda_dev` ainda citam, em comentário, as funções que saíram:
  só saem quando alguma fase recriar essas funções.
- `e_dev` (a versão sem empresa, sem parâmetro) — **saiu na F67** (`0193`): sem consumidor depois da conversão; o dev por empresa é `e_dev_na(p)`, que só a plataforma satisfaz.
- `pode_escrever_filial(fid)` (`0062`; desde a F67 `0186`) — responde pela EMPRESA DA FILIAL: delega a
  `pode_escrever_unidade(empresa_da_filial(fid), fid)`; filial que não existe (ou nula) fecha até para o admin.
- **As quatro funções de conjunto da forma-alvo** — `empresas_do_membro()`, `empresas_de_escrita()`,
  `empresas_de_admin()`, `unidades_de_escrita()` (`0157`) — são chamadas pelas policies desde a F66 (`0175`–`0178`),
  içadas (`= any (array (select …))`, uma avaliação por statement); as seis policies de escrita por unidade trocaram
  `pode_escrever_filial(filial_id)` pelo par `(empresa_id, filial_id)` sobre `unidades_de_escrita()` (R-ACC-109).
  `e_plataforma()` (`0154`, sobre o retrato `plataforma_admins`) é consumida desde a F67 por `papel_na_empresa` (a
  plataforma é dev em toda empresa) e pelas RPCs de conta (agir sobre a conta que é de outra empresa).
  **Desde a F72B (`0254`–`0257`) as policies de escrita e de `/admin` decidem SÓ por elas** — sem o piso de cargo ao lado: o conjunto já
  é "as empresas em que este cargo vale" (cargo ativo, perfil vivo, e o ramo da plataforma), então a empresa da linha estar nele é a decisão inteira.
  A trava é a 6a-quinquies de `catalogo_policies.sql` (as 24, na forma EXATA do conjunto) e a matriz de comportamento é
  `supabase/tests/cargo_por_conjunto.sql`.

A regra mora **no Postgres** (essas funções + policies, migrations `0061`→`0078`) — o termo e
o `.docx` também são matéria de filial (`0069`), guardado nas RPCs `security definer` que os
escrevem. `src/lib/auth/papeis.ts` é vocabulário e ergonomia (rótulos, hierarquia numérica,
`papelAtende`); as guardas de Server Action (`exigirDev`/`exigirAdmin`/`exigirEscrita`/
`exigirEscritaEm`/`exigirPapel`, em `src/lib/auth/acesso.ts`) dão a **mensagem em pt-BR**, não
a segurança — o RLS é o guarda-costas real, e as duas camadas concordam por construção porque
chamam as mesmas funções do banco. `idOperador()` responde só "existe sessão?", nunca "pode
fazer isso?". **Cargo nunca vem de `raw_user_meta_data`** (o próprio usuário edita esse campo).

### 4.3 O que só o `dev` faz, e como é gravado

Trocar o e-mail de uma conta, apagar conta (= perfil **arquivado**, `profiles.excluido_em`, +
conta removida do Auth — autoria histórica intacta, dez FKs de histórico apontam para
`profiles` com `NO ACTION`), encerrar sessões, e mexer na conta do suporte do sistema — tudo isso é da
PLATAFORMA (o cargo `dev`, que só se concede ou se tira por migration; RUNBOOK-BANCO, anexo da F69B). A recusa vale **no banco**:
trigger `profiles_guarda_dev` (`0073`) barra qualquer UPDATE numa linha `dev`, **inclusive o service role** (que policy não
alcança); desde a F69B nenhuma membership é `dev` (CHECK `membros_sem_cargo_dev`, `0230`) e `membros_guarda_dev` recusa pôr conta
da plataforma em `membros`.

Cargo, status e vínculos são gravados por **cinco RPCs `security definer` chamadas com a
sessão de quem clicou** — nunca o service role — (`definir_papel_usuario`,
`definir_status_usuario`, `definir_vinculos_usuario`, `apagar_usuario`,
`encerrar_sessoes_usuario`, migration `0074`; **desde a F67, `0189`, com `p_empresa` como 1º argumento**); a guarda
interna (`exigir_gestao_de(p_empresa, alvo, papel)`) recusa empresa nula, recusa com 42501 o pedido do cargo `dev` e a conta do
suporte do sistema como alvo (`0228`; vigente na `0243`), exige que o alvo seja membro DESTA empresa (antes da patente) e então
`e_admin_na(p_empresa)`; apagar conta e encerrar sessões passam por `e_dev_na(p_empresa)`, que só a plataforma satisfaz, e a conta que também é de OUTRA empresa só a plataforma
alcança; a trava do último administrador conta POR EMPRESA. **Ninguém age
sobre o próprio acesso** — nem o dev altera o próprio cargo por essa via. Toda ação
administrativa (cargo alterado, status alterado, vínculos alterados, e-mail trocado, conta
apagada, sessões encerradas) grava em `eventos_admin`.

### 4.4 Área `/dev` e a Zona destrutiva

`/dev` (só cargo dev, layout próprio + `exigirDev` — defesa em profundidade, espelha
`admin/layout.tsx`): diagnóstico, **13** checagens de integridade só-leitura (`CHECAGENS`, `src/lib/queries/dev.ts`), migrations
`0077`+`0085`+`0095`+`0098`+`0110`+`0127`+`0136`+`0164` — `conflito_entre_filiais` é da F24; `detentor_em_estado_sem_dono`, da `0110`; `reserva_aberta`, da F41;
`backup_orfao` (objeto em `backups-import` sem operação correspondente), da **F54** (`0136`,
09/09/2026); `kit_motivo_orfao` (o motivo do kit tem de existir na empresa dele), da `0164` —, mais a **14ª**,
`login_divergente_do_vinculo` (`0246`, F70C), que é só de DIAGNÓSTICO: vive em `CHECAGENS_DE_DIAGNOSTICO`, aparece no card
"Integridade (do sistema)" e fica FORA do alarme —, auditoria completa com export e manutenção. Desde a **F55** (`0138`,
10/09/2026) o SQL das 13 do alarme mora num **núcleo** único, `checagens_integridade_nucleo()`
(`security definer`, fechada por `revoke` de `public`/`anon`/`authenticated`/`service_role` —
só alcançável pelas portas abaixo), e DUAS portas o expõem: `dev_checagens_integridade()`
(guarda `e_plataforma()` desde a F69B, `0229`; na F67 era `e_dev_na(empresa_legada())`; a tela `/dev`) e
`checagens_integridade_resumo()` (guarda: a plataforma OU membro ativo de alguma empresa desde a `0229`, sem a coluna `amostra`;
o resumo é do SISTEMA — usada pelo smoke agendado do `saude.yml`, que roda com conta de cargo `consulta`). A decomposição existe porque
o alarme agendado precisa das contagens sem ser dev, e um resumo que chamasse a função da
`/dev` por dentro seria recusado: `security definer` troca o `current_user`, não o JWT que
a guarda de cargo lê. SQL **fixo** dentro das três; **console de SQL é proibido** (assunto do Supabase
Studio) e função que receba SQL como parâmetro é proibida — mesmo com a lista de consultas
fechada no TypeScript, é execução arbitrária com os privilégios do dono da função.

`/dev/destrutivo` ("Zona destrutiva", F23) acrescenta ferramentas destrutivas **nomeadas** —
apagar ativo/movimentação/item, resetar acervo ou lançamentos (por filial ou "tudo"), forçar
estado de ativo e saldo de item. Cada uma é uma RPC `security definer` com
`exigir_dev_para_destruir(p_empresa, …)` por dentro (`e_dev_na(p_empresa)` — desde a F69B só a plataforma passa, porque nenhuma membership é `dev` (`0230`) — + justificativa de 10+ caracteres).
**Desde a F67 (`0190`) toda ferramenta recebe `p_empresa` como 1º argumento**: a linha e a filial têm de ser da empresa
(42501 *"Este registro pertence a outra empresa."* / *"Esta filial pertence a outra empresa."*); o "tudo" é toda filial
DESTA empresa, com a confirmação `RESETAR TUDO — <N> ATIVOS` (ou `<N> LANÇAMENTOS`); a trilha grava a empresa ALVO. Nenhum
alcance multi-empresa existe;
confirmação digitada validada **na action E na RPC**, backup obrigatório (jsonb no evento
registro a registro; JSON no bucket `backups-import` conferido pela RPC + contagens
revalidadas para reset) e trilha gravada **dentro da própria transação** — se a trilha falhar,
nada é apagado. Isso não afrouxa a proibição do console de SQL: cada ferramenta tem SQL fixo.

**A imutabilidade do acervo é TRIGGER, não ausência de policy** (`guarda_acervo`, `0081`):
antes disso, `movimentacoes`/`lancamentos_item` só não tinham policy de UPDATE/DELETE — o que
segura `authenticated` mas não o **service role** (`rolbypassrls` + grants amplos de tabela).
Agora as duas tabelas recusam UPDATE/DELETE por trigger e `ativos` recusa DELETE fora da janela
`estoque.dev_destrutivo` (GUC local à transação, aberta só pelas RPCs oficiais e pela de import
— recriada na `0080` por isso, nessa ORDEM de apply: `0080` antes da `0081`). A marca
`movimentacoes.forcado`/`lancamentos_item.forcado` (`0079`) só é gravável dentro dessa janela.

**A única exceção à exclusividade do dev sobre apagar ativo** é a mesa de conflitos entre
filiais (F24, `0093`): o **nível administrador** apaga cadastro que esteja, NAQUELE INSTANTE,
num grupo de conflito — e só ele, em `/pendencias`. A RPC `apagar_ativos_conflito_filiais`
(`0093`→`0098`→`0100`) trava o GRUPO INTEIRO antes de revalidar (o gêmeo não pode sumir no
meio) — em dois tempos desde a `0098` e **serializada por `pg_advisory_xact_lock`** desde a
`0100` (o lock em dois tempos permitia duas sessões travarem as mesmas linhas em ordens
opostas — deadlock). É all-or-nothing, exige confirmação com a quantidade (`APAGAR <N>`) e
justificativa nas duas camadas, grava backup + trilha na mesma transação; acima de 25 ativos o
backup vira arquivo sob `conflito/<digest dos ids>/` (`0100` — conferir só o prefixo aceitava o
backup de outra exclusão). Apagar ativo **fora** de conflito continua só do dev, na Zona
destrutiva. **Desde a F67 (`0191`) o conflito é DENTRO da empresa**: as views agrupam por (empresa da filial, chave) —
o mesmo patrimônio em duas empresas não é conflito —, a RPC recebe `p_empresa`, recalcula o grupo dentro dela, recusa
ativo de outra (`exigir_ativos_da_empresa`) e serializa por `(hashtext('conflito_filiais_apagar'), hashtext(empresa))`.

**A trava do termo (F67, `0192`)**: o gatilho BEFORE INSERT `termo_exige_modelo_da_empresa` em `termos_gerados` recusa
(42501) o termo de empresa que não está em `empresas_com_modelo_de_termo()` (hoje só a WAP: os sete modelos `.docx`
carregam a identidade dela) — em qualquer caminho, inclusive o service role.

### 4.5 Visualizador — a outra porta (a porta pública por empresa, F68)

Sem conta: **senha de acesso**, gerida por empresa em `admin/senhas` e usada na porta pública DA EMPRESA,
`/r/<slug>/relatorios/**` (F68, v1.76.0; migrations `0208`–`0212`). É **outra porta**, não o cargo `consulta`.

- **A senha é do banco.** Vira bcrypt (pgcrypto) DENTRO do banco (`senha_acesso_criar`, `0211`) e é conferida lá, por
  `relatorio_publico_abrir(p_slug, p_senha, p_origem)` (`0212`): as cinco recusas (sem senha, errada, revogada, empresa
  inexistente, senha de outra empresa) respondem igual, e o contador `porta_tentativas` (`0210`) põe um teto por empresa e outro
  por origem antes de qualquer conferência. Não há hash no app.
- **A sessão é uma linha.** O token opaco (32 bytes) volta uma vez e o banco guarda só o sha-256 dele, em
  `sessoes_visualizador` (`0209`), por 24 h; o navegador leva o token no cookie `wap_porta`, com o caminho da empresa
  (`src/lib/auth/porta-rotas.ts`). Revogar a senha vale no request seguinte.
- **Duas funções executáveis por `anon`** são todo o canal: `relatorio_publico_abrir` e `relatorio_publico_dados` (uma lista
  fechada de pedidos, com lista branca que nunca leva nome de pessoa), chamadas pelo client de `src/lib/supabase/publico.ts` —
  chave `anon`, sem cookie de sessão. Função nova de `anon` é recusada por `k_secdef_anon` (`catalogo_secdef.sql`).
- **Sem client administrativo para o visualizador.** `resolverAcessoRelatorio()` (`src/lib/auth/acesso.ts`) responde só ao
  OPERADOR, com o client de sessão (RLS); o endereço antigo `/relatorios/**` sem operador recebe um 308 para a porta da WAP (o
  proxy). As senhas de antes da F68 (scrypt) não abrem a porta nova.

Peças em `src/lib/`:
- `supabase/client.ts` (browser) · `supabase/server.ts` (Server Components/Actions, RLS) ·
  `supabase/admin.ts` (service_role — só server-side) · `supabase/publico.ts` (a porta pública, `anon`) ·
  `supabase/proxy.ts` (middleware de sessão).
- `auth/papeis.ts`, `auth/acesso.ts`, `auth/otp.ts`, `auth/porta-rotas.ts`, `auth/dominios-texto.ts` — vocabulário,
  guardas, a porta e o texto dos domínios (a lista vem do banco). Detalhe de implementação de cada peça: `src/lib/auth/CLAUDE.md`.

### 4.6 Os estados do vínculo com a empresa (F70C)

Uma linha de `membros` (empresa, pessoa) está em UM de três estados. A linha nunca é apagada pela gestão de usuários: o nome da
pessoa segue legível para os colegas no "Quem fez" de tudo o que ela fez (`perfis_de_colegas`).

| Estado | Como se reconhece | Lê e escreve na empresa? | Na lista de usuários | Como se chega aqui |
|---|---|---|---|---|
| **ativo** | `ativo = true` | sim, pelo cargo e pelas filiais | aparece | "Convidar usuário" (cria ou reabre) ou "Reativar" |
| **inativo** (desativado) | `ativo = false`, `encerrado_em` nulo | não (vale no request seguinte) | aparece como "Desativado" | "Desativar" |
| **encerrado** (tirado) | `ativo = false` e `encerrado_em` preenchido (CHECK `membros_encerrado_inativo`) | não; sem filial de escrita nesta empresa | **some** | "Tirar da empresa" |

- **Quem leva de um ao outro:** Desativar e Reativar alternam ativo e inativo; "Tirar da empresa" leva ativo OU inativo a
  encerrado (e tira os vínculos de filial desta empresa); **de encerrado só se volta por "Convidar usuário"**, que REABRE a mesma
  linha com o cargo e as filiais do convite. "Reativar", editar cargo e filiais, encerrar sessões e trocar e-mail de um encerrado
  são recusados pelo banco (22023, a frase manda convidar de novo).
- **O encerrado é inativo para tudo que dá acesso** (`papel_na_empresa`, os conjuntos de empresas e de unidades, a trava do último
  administrador, o seletor de empresa): nenhuma função de acesso lê `encerrado_em`. Só leem a coluna `tirar_da_empresa`,
  `vincular_conta` (a reabertura), `conta_por_email` (o encerrado responde como não-membro), `contas_da_empresa` (o esconde), `exigir_gestao_de` (a recusa) e, no app, `listarUsuarios`
  (`src/lib/queries/admin.ts`, que o filtra).
- **O login é da CONTA, não da linha:** a conta só fica bloqueada no Auth quando não tem vínculo ativo em empresa nenhuma
  (encerrado conta como inativo), e a decisão é reconciliada com o banco depois de cada escrita (`src/lib/auth/login-desejado.ts`).
- Mesa de verdade: `docs/PLAN-F70C.md` §3.1 (a tabela estado × leitor) e `supabase/tests/tirar_e_reconvite.sql`.

## 5. Camadas do código (App Router)

```
Server Component (page.tsx)  ── lê ──▶  src/lib/queries/**      ── SELECT ──▶  Postgres (RLS)
        │                                                                          ▲
        └── form ('use client') ── Server Action ──▶ src/lib/actions/** ── valida com ──┐
                                                          │  src/lib/validators/** (Zod)  │
                                                          └────────── INSERT/RPC ─────────┘ (trigger aplica a regra)
```

- **Server Components por padrão.** `'use client'` só onde precisa (forms, charts, realtime).
- **Leituras** → funções tipadas em [`src/lib/queries/`](../src/lib/queries/) (ex.: `ativos.ts`, `movimentacoes.ts`, `itens.ts`, `relatorios/*`, `pendencias-detalhe.ts`).
- **Escritas** → **sempre** via Server Actions em [`src/lib/actions/`](../src/lib/actions/) (ex.: `movimentacoes.ts`, `ativos.ts`, `compras.ts`, `itens.ts`, `importar.ts`, `termos.ts`, `senhas.ts`, `admin.ts`), com validação Zod em [`src/lib/validators/`](../src/lib/validators/).
- **Regras de negócio** compartilhadas (rótulos, transições, De→Para, formatação) em `src/lib/dominio.ts`, `src/lib/format.ts`, `src/lib/patrimonio.ts`.

## 6. Import de startup por filial (`admin/importar`)

O caminho mais complexo do sistema — go-live novo de uma filial, só modo *Substituir tudo*. Motor puro em [`src/lib/import/`](../src/lib/import/) (parse CSV/`.xlsx` → `vocabulario.ts` (o vocabulário, lido do banco e passado por parâmetro — F56) → `resolver-patrimonio.ts` → `plano.ts` → `correcoes.ts`), Server Action em `src/lib/actions/importar.ts`, RPC transacional destrutiva `importar_ativos_substituir` no banco.

Salvaguardas (invariantes que **nunca** afrouxam): backup automático, confirmação pelo nome da filial, preview tudo-ou-nada com erros linha a linha, re-checagem de contagens sob advisory lock (TOCTOU), `arquivoHash` do CSV original imutável, tetos de arquivo/linhas/colunas/conteúdo numa fonte só (`src/lib/import/limites.ts`, F56). As correções de erro se fazem **no próprio preview** (agrupadas/em massa), auditadas em `import_logs.correcoes`.

> A RPC destrutiva **contém `delete from public.ativos`**, o que bate no "gate" do classificador do modo autônomo — mas o gate reage à EXECUÇÃO do `delete`, não à sua DEFINIÇÃO: medido três vezes (migrations `0048`, `0064` e a sonda registrada no Anexo A do runbook), `apply_migration`/`execute_sql` via MCP não dispara o classificador para um `create or replace function` cujo corpo contém a string — só uma execução real do `delete` poderia. Por isso as migrations desta cadeia são aplicadas pelo **agente, via MCP**, com a mesma verificação pós-apply que qualquer migration não-destrutiva recebe — não à mão pelo Johnny no SQL Editor; a `0139` e a `0140` (F56) foram aplicadas assim em ensaio e em produção (14/09/2026). **Todo o procedimento** (aplicar, conferir assinatura, recarregar o PostgREST, smoke) está em [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md).

## 7. Termos gerados (`.docx`)

Ao registrar a movimentação, o sistema oferece o termo pronto. `docxtemplater` + `pizzip` preenchem os 7 templates de `src/templates/termos/*.docx` (server-side; `serverExternalPackages` no `next.config.ts`); `docx-preview` mostra o arquivo real no navegador antes do download. Lógica em [`src/lib/termos/`](../src/lib/termos/) e `src/lib/actions/termos.ts`. Plano de origem: [`PLANO-TERMOS.md`](PLANO-TERMOS.md).

## 8. Relatórios

- **Ao vivo** (`/relatorios/[filial]`, `geral` = consolidado) — derivado a cada request; KPIs, gráficos Recharts (via `chart` do shadcn), 3 grupos no formato do e-mail. Queries em `src/lib/queries/relatorios/`; lógica de série/período/resumo em `src/lib/relatorios/`.
- **O recorte das leituras de relatório é LISTA, nunca nulo (F60).** Toda RPC `rel_*` que recorta por filial recebe `p_filiais smallint[]` e liga o recorte a uma coluna de filial por `= any (p_filiais)`; NULL e `'{}'` devolvem ZERO linhas. O **consolidado** (`geral`) é a lista EXPLÍCITA de TODAS as filiais, **inclusive as desativadas**, montada num lugar só — `filiaisDoConsolidado`/`recorteDeFiliais` em `src/lib/queries/relatorios/recorte-filiais.ts`, o único ponto onde o `filialId: number | null` da camada vira lista (a camada segue `number | null` por dentro até a F63). ⚠ Nunca `listarFiliais()` para montar consolidado: ela lê só as ativas e apagaria em silêncio o acervo de filial desativada. `rel_*` nova passa pela trava — `src/lib/validators/rpcs-recorte-sql.test.ts` na mesa e o bloco 7 de `supabase/tests/catalogo_secdef.sql` no CI; a única exceção (`rel_saldo_colaborador`, que recorta por pessoa) mora em `k_excecoes_recorte`, lá. A régua inteira: emenda F60 da [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) (R-ACC-73 em diante). As migrations `0141`–`0145` estão aplicadas no ensaio e em produção desde 17/09/2026 (atas F60 (l) e (m) em [`DECISOES.md`](DECISOES.md)); a troca de assinatura seguiu a receita "A janela do `drop`" do [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md), que vale de novo para qualquer função chamada pelo app que mude de nome.
- **A porta não aceita nulo nas `rel_*`.** Nenhuma `rel_*` está em `ARGUMENTOS_ANULAVEIS` (`src/lib/supabase/rpc.ts`): `chamarRpc(client, 'rel_…_filiais', { p_filiais: null, … })` não compila (`linhas-tipos.test.ts`). O único nulo de domínio que sobrou num recorte de filial é o `ALCANCE_DO_RESET` da Zona destrutiva — escrita, não leitura, e da F67.
- **`/itens` e o saldo de itens em DOIS NÍVEIS, numa leitura paginada.** `rel_saldo_itens_filiais(p_filiais, p_ate)` devolve uma linha por (filial do recorte, item) e o NÍVEL DO TOTAL (`filial_id` NULL), calculado sobre o CONJUNTO — nunca a soma das linhas, porque os clamps por chamado não são aditivos entre filiais. A ÚNICA leitura dela em `src/**` é `lerSaldoItensEmNiveis` (`src/lib/queries/relatorios/fonte-operador.ts`, por `paginarTodos` com a ordem do corpo imposta — trava por AST em `relatorios/itens.test.ts`): a resposta tem (filiais + 1) × itens linhas, e o `max-rows` de 1.000 do PostgREST a cortaria calado. No volume de hoje são 2 idas por render de `/itens`, em vez das 7 da F59. `/itens` passa todas as filiais: as colunas são as linhas das ATIVAS, o consolidado é o nível do total, e a diferença é `estoqueForaDasColunas` (`src/lib/queries/itens.ts`: `separarNiveisDeSaldo`, `montarSaldosPorFilial`, `somarSaldosDaSelecao`). ⚠ Quem ler a função em SQL escolhe o nível pelo nulo (`where filial_id is null` para o total) — sem isso `select … into` pega uma linha qualquer e `count(*)` conta o dobro.
- **O as-of calcula a filial NA DATA, e o custo dele está orçado.** `rel_estoque_asof_filiais` ancora em `ativos` e acha a última movimentação efetiva por `cross join lateral`; o recorte vale sobre a filial CALCULADA, nunca sobre `ativos.filial_id` (pré-filtrar pela filial de hoje tira do passado o ativo transferido depois). Mudar o corpo dele deixa `src/lib/validators/asof-orcamento.test.ts` vermelho até `docs/perf/asof-orcamento.json` ser medido de novo.
- **As três tabelas do período têm teto com aviso.** `TETO_LINHAS_TABELA` (2.000, `src/lib/relatorios/teto-tabela.ts`): acima dele a tabela mostra as mais recentes e o total EXATO (um `count` a mais), e o snapshot guarda o corte na chave opcional `tabelasTruncadas` da forma V2 — nunca `meta.schema: 3`.
- **Cor dos gráficos (F32/RV-21):** `--chart-1..5` (`src/app/globals.css`) são a escala categórica da casa — azul e amarelo da marca + `#16a34a`/`#6d28d9`/`#db2777`, valor único nos dois temas — não mais os cinzas de fábrica do shadcn. A régua: **série nova usa o token, nunca hex avulso**. Isso vale só para série que **não é status**: cor de status continua vindo de `STATUS_CHART_COLOR` (`src/lib/dominio.ts`), a língua do status na página inteira (tile, segmento empilhado, badge, swatch do glossário). Armadilha: `fillRotuloSegmento` (`src/lib/relatorios/rotulo-grafico.ts`) só sabe converter hex e os tokens listados em `TOKEN_PARA_HEX`; cor nova via `var(--…)` que não passe por ali cai em luminância 0 e o rótulo do segmento sai branco em silêncio.
- **Snapshot semanal** (`/relatorios/gerados`) — congela o estado num jsonb imutável.
- **Acesso por senha** — não passa por estas rotas: `(app)/relatorios/**` atende só o operador; quem entra por senha usa a porta pública `/r/<slug>/relatorios` (ver §4.5).

## 9. Banco, migrations e CI

- **Migrations** em `supabase/migrations/` são a **fonte da verdade** desde a F1 (de `0001` até a última — o intervalo não se escreve aqui, ele envelhece a cada fase: `ls supabase/migrations`; a `0029` não existe). Nunca editar uma migration já aplicada — toda mudança é uma nova. O rascunho original `schema.sql` foi aposentado (21/07/2026). *(Emenda F19: o intervalo estava congelado em `0040`. Emenda de 30/08/2026: estava congelado em `0057`. Emenda F59, 16/09/2026: estava em `0124`. Emenda F60, 17/09/2026: estava em `0140` — e as `0141`–`0145` estão no repositório sem apply em banco real, ver o Anexo A do [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md).)*
- **O fuso do banco é `America/Sao_Paulo`** desde a `0124` (30/08/2026), gravado com `alter database … set timezone`. Antes a sessão rodava em UTC e toda RPC que carimbava data com `current_date` gravava o dia seguinte entre 21h e meia-noite BRT — o defeito que a dívida técnica listava como item W, corrigido pela CLASSE em vez de RPC a RPC. Código novo pode chamar `public.hoje_brt()` para deixar a intenção escrita; `supabase/tests/fuso_do_negocio.sql` recusa a reversão no CI. Motivação e trade-offs em [`SYSTEM-DESIGN-2026-08-30.md`](SYSTEM-DESIGN-2026-08-30.md) §5.2.
- **Tipos** gerados do schema em `src/lib/types/database.ts` (`npm run db:types`) — não editar à mão.
- **CI** (`.github/workflows/ci.yml`): job `verificar` (`lint` + `test` + `build`) e job `banco-sem-docker` (sobe Postgres 17, aplica `0001`→última migration em ordem e roda os roteiros de `supabase/tests/` e o injetor de mutações). *(Emenda F59: o texto dizia `banco`, o job antigo com Docker, que saiu na v1.51.1.)*
- **Policy de RLS nova ou alterada passa pela doutrina do predicado** (emenda F59 da [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md), R-ACC-63 em diante): `col = any (array (select public.<fn>()))` sobre função `setof`, nunca `fn(col)`. `src/lib/validators/policies-initplan.test.ts` reprova na mesa e o bloco 4 de `supabase/tests/catalogo_policies.sql` no CI; exceção se declara **lá**, em `k_excecoes_predicado`, por ocorrência, com motivo e destino.
- **Deploy/migrations em produção:** [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md) (topologia prod/ensaio, o gate, apply manual, armadilhas conhecidas).

## 10. "Quero mudar X → mexo em Y"

| Quero… | Mexo em… |
|---|---|
| onde o CARGO de alguém mora, ou quem o lê | `membros` (`0153`; as funções que o leem, `0158`) — nunca `profiles.papel`/`ativo`, congelados. No app, `getOperador`/`cargoDoRequest` (`src/lib/auth/acesso.ts`) perguntam `papel_na_empresa` pela empresa ESCOLHIDA da sessão (desde a F70; antes, a legada explícita), e `src/lib/queries/admin.ts` lista os membros da escolhida. A trava que reprova a volta: `src/lib/validators/cargo-em-membros.test.ts` + `supabase/tests/cargo_em_membros.sql`; o rollback, `supabase/rollback/F62-*` |
| **o cargo numa policy nova** (escrita, `/admin`) | O CONJUNTO do cargo, nunca um piso: `empresa_id = any (array (select public.empresas_de_admin()))` (ou `empresas_de_escrita()`; o par `unidades_de_escrita()` quando a escrita é por filial) — forma literal das 24 de `0254`–`0257`. Não existe função de cargo sem empresa: `papel_atual()`, `e_admin()` e `pode_escrever()` saíram na `0258`, e migration depois dela que **executa** `create`/`rename` de uma das quatro do cargo sem empresa (as três da `0258` e a `e_dev` sem parâmetro) reprova na mesa (`src/lib/validators/cargo-sem-empresa-f72b.test.ts`; comentário não reprova). Policy nova de escrita entra na lista nominal `k_cargo_por_conjunto` de `supabase/tests/catalogo_policies.sql` (6a: nenhuma de `public`/`storage` cita as quatro; 6a-quinquies: as 24 na forma EXATA; 6b: as 3 tabelas de leitura por cargo não afrouxam; 16a/16b: a classe) e ganha caso na matriz de comportamento `supabase/tests/cargo_por_conjunto.sql` (M0–M8). O cargo POR EMPRESA em função (RPC) segue `papel_na_empresa`/`e_admin_na`/`pode_escrever_na` (§4.2) |
| **voltar a F72B** (devolver os pisos e as três funções) | `supabase/rollback/F72B-desfaz.sql` — recria `papel_atual()`, `e_admin()` e `pode_escrever()` (corpo, comentário e EXECUTE da última definição antes da `0254`: a `0225` e a `0072`), notifica o PostgREST e devolve o piso às 24 na ordem INVERSA dos lotes (`0257` → `0254`); idempotente, só catálogo, é o PRIMEIRO de todo roteiro de rollback, imediatamente antes de `F72-desfaz.sql`. Ensaio: `supabase/tests/f72b_rollback.sql`; trava de disco: `src/lib/validators/rollback-f72b.test.ts`. Em produção, depois do deploy e antes da `0258`: o revert do PR e o deploy primeiro, depois o roteiro; depois da `0258` o app não chama as três e a ordem não importa |
| uma transição de estado nova/diferente | `src/lib/dominio.ts` **e** uma nova migration do trigger (`0004` é a base) — os dois lados |
| um vocabulário De→Para de MOTIVO | `src/lib/dominio.ts`; cadastro em `admin/motivos` |
| o vocabulário do IMPORT (unidade/tipo/situação/prefixo) | as tabelas da migration `0139` (`unidades_apelidos`, `import_termos_categoria`, `import_termos_estado`, `import_prefixos_patrimonio`), lidas por `src/lib/queries/vocabulario-import.ts` e as funções puras de `src/lib/import/vocabulario.ts` (F56 — `deparas.ts` deixou de guardar o vocabulário). Só o apelido de unidade tem tela: `admin/filiais`; Tipo/Situação/prefixo mudam só por migration nesta fase |
| uma validação de formulário | o schema Zod em `src/lib/validators/**` (vale no cliente e no servidor) |
| uma nova leitura para uma tela | uma função em `src/lib/queries/**`, consumida pelo Server Component. Desde a F58 a leitura passa pela porta: `select` LITERAL (string concatenada não compila), um descritor em `src/lib/queries/formas/*.ts` (`leituraDeRelacao`/`leituraDeRpc`, e `naoNulas` quando o call-site filtra `.not(coluna, 'is', null)`) com o schema Zod amarrado ao tipo inferido do `select`, e o resultado por `linhasDe`/`linhaDe`/`valorDe` (`src/lib/supabase/linhas.ts`) — nunca `data as Tipo` nem `z.custom<T>()` sem predicado. Colunas explícitas → `z.strictObject`; `select('*')` → `z.looseObject`. O descritor entra em `CATALOGO` (`formas/catalogo.ts`), que o conferidor lê; `catalogo.test.ts`, `sem-cast-de-leitura.test.ts` e `sem-custom-sem-predicado.test.ts` reprovam o que escapar |
| **ler uma tabela INTEIRA em lote** (backup, snapshot, relatório) | `paginarTodos(rotulo, pagina, cap)` ou `paginarPorIds(rotulo, ids, pagina, cap)` de `src/lib/queries/relatorios/comum.ts`. O `cap` é OBRIGATÓRIO (esquecer é erro de `tsc`) e é a constante `CAP_*` do DOMÍNIO lido, com a conta escrita ao lado (≥ 20× o volume de 16/09/2026, piso 10.000); acima dele a leitura LANÇA. Keyset (`{ porChave, chaveDe }`) só quando o cursor é a PK `id` de uma tabela — `comum.test.ts` trava por AST; ordem composta, RPC e lista de tela ficam em OFFSET, com o motivo na chamada. Domínio que passou do teto refaz a conta, nunca troca a constante por uma maior (F60) |
| **uma RPC de relatório nova (`rel_*`)** | o recorte como LISTA: `p_filiais smallint[]` ligado por `<tabela>.filial_id = any (p_filiais)` em conjunção direta, `language sql stable security invoker set search_path = public`, NÃO `strict`, e `revoke all … from public, anon` + `grant execute … to authenticated, service_role` na mesma migration. `rpcs-recorte-sql.test.ts` diz na mesa o que falta; o bloco 7 de `catalogo_secdef.sql` confere no CI. Trocar a assinatura de uma que o app já chama é NOME NOVO + `drop` da velha em arquivo separado, depois do deploy (a receita "A janela do `drop`" do `RUNBOOK-BANCO.md`). Se ela alcançar o visualizador (módulo que aceita `DbClient`), a catraca de `fronteira-viewer.test.ts` sobe — com ata (F60) |
| **não pagar duas vezes a mesma leitura no mesmo request** | `memoizarPorUnidades` (`src/lib/queries/memo-do-request.ts`) com um `cache(() => new Map())` no escopo do módulo e a chave primitiva `chaveDasUnidades` (`src/lib/auth/recorte-leitura.ts`) — `cache(fn)` com objeto de unidades como argumento NUNCA acerta (o React compara por `Object.is`). Só para contagem de acervo recortada; nunca vínculo nem cargo (ADR-002 §4) (F60) |
| **chamar uma RPC** | `chamarRpc(client, 'nome', args)` de `src/lib/supabase/rpc.ts` — a porta única, que devolve o builder (`.single()`, `.order().range()` continuam). `rpc-unica-porta.test.ts` reprova `.rpc(` em `src/**` fora dela, em qualquer grafia; script que chama RPC direto entra com motivo em `ISENCOES_DE_SCRIPTS`. `Json` se monta com `JsonSerializavel`/`paraJson` (`src/lib/supabase/json.ts`), sem `as unknown as`. O RETORNO de uma RPC que escreve é um recibo (`reciboDeRpc`), provado contra o corpo vivo por `formas/rpc-retorno-sql.test.ts`, e a falha de forma dele degrada — a escrita já commitou |
| **um argumento de RPC que aceita `null`, ou um retorno que o gerador diz não-nulo e vem nulo** | os mapas nominais de `src/lib/supabase/rpc.ts` — `ARGUMENTOS_ANULAVEIS`, `COLUNAS_DE_RETORNO_ANULAVEIS`, `ESCALARES_ANULAVEIS` —, cada entrada com o MOTIVO e a EVIDÊNCIA (trecho do corpo vivo), conferida por `rpc-mapas-sql.test.ts`. *(Emenda F60: `RECORTE_DO_RELATORIO` deixou de existir — as `rel_*` recebem `p_filiais smallint[]` e NÃO entram neste mapa; uma `rel_*` que voltar a ele estaria declarando um nulo que significa "tudo", e a trava de recorte a reprova.)* |
| **uma coluna de view que o gerador declara anulável e nunca é** | `COLUNAS_DE_VIEW_NAO_NULAS` em `src/lib/supabase/colunas-de-view.ts` (evidência na definição viva, conferida por `colunas-de-view-sql.test.ts`) e `naoNulaNaView(view, coluna, schema)` no schema da leitura — sem a marca, a amarração recusa o schema não-nulo |
| **a tradução de uma mensagem de erro do banco** | a frase NOMEADA em `src/lib/supabase/erros-do-banco.ts` (`MSG_SQL` para `raise` nosso, com as grafias com e sem acento; `CONSTRAINTS_TRADUZIDAS` para nome de constraint/índice; `FRASES_DO_MOTOR`/`FRASES_DO_AUTH` para o que não vem de SQL nosso) e o ramo em `src/lib/actions/erros.ts` casando por `casa`/`casaConstraint`. `erros-do-banco-sql.test.ts` exige cada grafia no CORPO VIVO de uma função (ou gêmea de acento de uma viva) e cada nome no esquema vivo; `casamento-por-texto.test.ts` reprova texto solto fora da lista. Migration que reescreve `raise` ou recria índice com outro nome derruba o `npm run test` nomeando o ramo |
| **conferir as formas contra um banco de verdade** | `scripts/formas/conferir.mts` (só leitura; confere a identidade do alvo antes de ler) com os descritores do `CATALOGO` — nunca uma cópia —, e `scripts/formas/varrer-evidencias.mts` antes de a saída virar evidência. RPC que escreve não é chamada |
| **o filtro de filial de uma leitura** | três passos, e nunca lista crua (F57): a SELEÇÃO sai de `src/lib/filtros/filial.ts` (URL + padrão do cargo — `selecaoDeUnidades`, `selecaoDeUnidadesPorSlug`, `selecaoDeUnidadesSemPadrao`); a página passa por `efetivar(recorteDe(sessão), seleção)` de `src/lib/auth/recorte-leitura.ts`; a query recebe `UnidadesEfetivas` e aplica com `recortarPorUnidade` (`src/lib/queries/recorte-consulta.ts`), o único tradutor para filtro de consulta. "Todas", "nenhuma" e o Consolidado (`filial_id is null`) são MODOS com nome — `[]` passado a uma query não compila, e `recorte.test.ts` reprova um `efetivar` que não receba o recorte da sessão |
| **o que uma sessão pode LER** | `recorteDe({ empresaId, unidades })` em `src/lib/auth/recorte-leitura.ts` — desde a F70 EXIGE o contexto (`recorteDe(null)` não compila): o recorte da área logada é o da EMPRESA ESCOLHIDA, montado SÓ por `src/lib/empresa/recorte.ts` (`recorteDaSessao()` no render, memoizado; `recorteDaEmpresa(client, aut.empresaId)` na Server Action). A porta pública usa `recorteDaPorta()` (universal: a empresa da senha recorta no banco), só em `src/app/r/**`. A consulta traduz o `todas` pela família da fonte — o 4º argumento OBRIGATÓRIO de `recortarPorUnidade` (`'empresa_id'`, `'unidades'`, `'empresa'`) |
| **a empresa da sessão, ou trocar de empresa** | `src/lib/empresa/contexto.ts` — `contextoDoApp()` (os três desfechos `ok`/`semEmpresa`/`falha`), `empresaDaSessao()` no render, a guarda (`aut.empresaId`) na Server Action; o ÚNICO leitor do cookie `empresa_escolhida`. O ÚNICO escritor é a action `escolherEmpresa` (`src/lib/actions/empresa.ts`), depois de o banco confirmar; o destino da troca, `src/lib/empresa/destino-da-troca.ts` (puro, sem redirecionamento aberto). O seletor: `src/components/layout/seletor-empresa.tsx`. A catraca `src/lib/auth/empresa-legada-catraca.test.ts` conta `aut.empresaId`/`empresaDaSessao()` por arquivo (F70) |
| **a sigla, o nome ou a cor de uma empresa (o que a tela mostra dela)** | são colunas da LINHA de `empresas` (`sigla`, `0237`; `cor_acento`, `0152`; `nome`): mudar é **migration** (RUNBOOK, Anexo F70B), nunca a da WAP, e não há tela para mudar depois (a F73 escolhe a marca só no NASCIMENTO, `nascer_empresa`). A tela lê pelo contexto (`contexto_com_marca`, `0238` → `src/lib/empresa/contexto.ts` → `escolhidaDaSessao()` em `src/lib/empresa/identidade.ts`) e a sigla desce por PROP do Server Component (nenhum `'use client'` lê o contexto). A cor só chega ao CSS pela derivação `derivarCoresDaMarca` (`src/lib/identidade/cor.ts`, pura) e pelo `<style>` de `MarcaDaEmpresa`: os tokens `--marca-acento`/`--marca-acento-texto` são consumidos SÓ pelos seis arquivos da moldura (`src/components/layout/{marca,app-header,user-menu,progresso-navegacao,viewer-header,viewer-nav}.tsx`); selo, âmbar, destrutivo e gráfico nunca. Travas: `cor.test.ts`, `moldura.test.ts`, `marca-da-empresa.test.tsx`, `identidade-por-empresa.test.ts` |
| **a régua do número de patrimônio de uma empresa** | `patrimonio_digitos` da linha da empresa (1–12, default 7); o formato é do TypeScript (decisão 5 da F56): `formatoPatrimonio(digitos, sigla)` em `src/lib/patrimonio.ts`, passado SEM padrão a `canonicalizarPatrimonio`/`parsearLista`/`expandirFaixa`. No render, `formatoDaEscolhida()`; na Server Action, a empresa da GUARDA (`aut.empresaId`); no import, a da FILIAL; Client Component recebe o formato por prop. Nenhuma régua vem de entrada. Trava: `src/lib/patrimonio-regua.test.ts` (a catraca) e `patrimonio-sql.test.ts` |
| **liberar ou bloquear o termo de uma empresa, ou o texto do aviso** | a LISTA é do banco: `empresas_com_modelo_de_termo()` (`0192`) — liberar uma empresa é migration com os modelos dela (RUNBOOK, Anexo F70B); a tela acompanha sozinha pelo `emite_termo` do contexto (prop `emiteTermo` em `painel-sucesso.tsx`, `termos-da-ficha.tsx`, `fila-pendencias-tabela.tsx`). A frase do aviso é uma só, `MSG_TERMO_INDISPONIVEL` (`src/lib/termos/disponibilidade.ts`), igual ao literal do gatilho — `disponibilidade.test.ts` confere contra a migration. Nenhuma lista de empresas em TypeScript |
| **o nome do sistema, o crédito, ou a sigla das telas sem sessão** | `src/lib/identidade/sistema.ts` (`identidadeDaEmpresa({ sigla })`, `identidadeDoSistema()` = o padrão da instância, `SIGLA_PADRAO`): "Estoque TI" e o crédito são do PRODUTO, iguais em toda empresa (08/12-3); a sigla padrão é a das telas sem sessão (login, definir senha, `not-found`, erros) até a F73B (08/12-4; 11/12-1). `sem-sessao-sem-contexto.test.ts` proíbe essas telas de chamar o contexto; `sem-sigla.test.ts` e `sem-literais.test.ts` proíbem a sigla literal fora da lista permanente |
| **a marca (título, cor, chip) da porta pública** | o pedido `marca` de `relatorio_publico_dados` (`0239`, lista branca `k_lista -> 'marca'` espelhada em `src/lib/relatorios/lista-branca-porta.ts`), lido UMA vez por request por `marcaDaPorta` (`src/lib/relatorios/porta-sessao.ts`) e escrito pelo layout `src/app/r/[empresa]/layout.tsx`. Slug inexistente = a recusa `empresa`, sem dado; o layout não chama `notFound()` |
| **os domínios de e-mail que uma empresa aceita** | são DADO (`empresa_dominios`), mudados pela **aba "Domínios"** de Administração › Usuários, **como a plataforma** (`acrescentarDominio`/`retirarDominio` em `src/lib/actions/admin.ts` → `acrescentar_dominio_da_empresa`/`retirar_dominio_da_empresa`, `0244`; a trilha vai na mesma transação; o último não sai) — **nunca migration** (a receita do Anexo F69 foi superada; RUNBOOK, Anexo F70C). Quem lê é o administrador da empresa (`dominios_da_empresa`; `dominiosDaEmpresa` em `src/lib/queries/admin.ts`; a ordem é derivada: `created_at`, o mais curto, o alfabético), e o formulário recebe a lista por prop do Server Component. O gatilho `handle_new_user` continua lendo a tabela. Travas: `dominios_por_tela.sql`, `dominios_login.sql`, `governanca-f70c.test.ts`, `dominios-da-empresa.test.ts` |
| **o texto da lista de domínios ("Só e-mails … podem ser convidados", o placeholder)** | `src/lib/auth/dominios-texto.ts` (`textoDosDominios`, `emailCasaDominios`, `msgDominioNaoAceito`, módulo puro), com a lista lida do banco para a empresa da guarda; os schemas são fábricas em `src/lib/validators/admin.ts`. **O espelho TypeScript dos domínios saiu do repositório na F71** (decisão 09/12-6): a ajuda aponta para "a aba Domínios" de Administração › Usuários e nunca traz a lista. Travas: `espelho-dominios.test.ts`, `dominios-sql.test.ts` |
| **quem decide se o login de uma conta fica bloqueado (a regra do login desejado)** | a regra é UMA, com dois espelhos: `login_bloqueio_desejado` (`0246`, interna) e `loginBloqueadoDesejado` em `src/lib/auth/login-desejado.ts` (bloqueada ⇔ tem vínculo e nenhum ativo; o resto é nulo). O protocolo (`reconciliarLogin`: escreve, relê `login_bloqueado_desejado`, corrige até 3 vezes) vive no mesmo módulo; `aplicarLoginNoAuth` (`src/lib/actions/admin.ts`) continua o ÚNICO `updateUserById`. Mudar a regra é mudar os dois lados e a 14ª checagem juntos. Travas: `login-desejado.test.ts`, `conta-compartilhada.test.ts`, `tirar_e_reconvite.sql` |
| **o rótulo "(suporte do sistema)" num "Quem fez"** | `rotularAutor` e `ROTULO_SUPORTE_DO_SISTEMA` em `src/lib/autoria.ts` (puro) e o conjunto `suporteDoSistema()` em `src/lib/queries/suporte-do-sistema.ts` (`ids_do_suporte_do_sistema()`, `0247`, uma leitura por request). Nunca por heurística de leitura; leitor novo de autor traz o id do autor e rotula na query. Travas: `autoria.test.ts`, `suporte_do_sistema.sql` |
| **uma checagem de diagnóstico do `/dev` que não deve alarmar (a 14ª, `login_divergente_do_vinculo`)** | `CHECAGENS_DE_DIAGNOSTICO` em `src/lib/queries/dev.ts` (`dev_checagem_login_divergente`, `0246`, só `chave, total`, sem amostra), mostrada no card "Integridade (do sistema)" com a marca "fora do alarme". Ela NÃO entra em `CHECAGENS`, no núcleo nem na linha de base; entrar no alarme é decisão do Johnny, com o molde F64 inteiro num commit só. Trava: `scripts/smoke/cobertura.test.mts` |
| **a lista das contas do suporte do sistema** | só leitura, no `/dev`: `contas_da_plataforma()` (`0247`) → `contasDaPlataforma` em `src/lib/queries/dev.ts` → `src/components/dev/contas-da-plataforma.tsx`. Conceder ou tirar esse acesso segue por migration (RUNBOOK, Anexo F69B), nunca por tela. Travas: `suporte_do_sistema.sql`, `fronteira-admin.test.ts` |
| **uma leitura direta (sem `efetivar`) de tabela com `empresa_id`** | `daEmpresa(consulta, empresaId)` de `src/lib/empresa/igualdade.ts` — o ÚNICO trecho com o literal da coluna nas leituras. `src/lib/empresa/leitor-direto.test.ts` (trava 8) varre cada `.from()` de tabela com `empresa_id` e de view do acervo: sem a igualdade nem `recortarPorUnidade`, só como exceção NOMEADA e contada (por id de registro já validado, por filial, gestão pela empresa) |
| **uma escrita SEM filial (destino S)** | a empresa é `aut.empresaId` da guarda, e a action recebe a empresa do RENDER (campo oculto ou prop `empresaId`, preenchido com `await empresaDaSessao()`) e chama `conferirEmpresaDoRender(aut, empresaDoRender)` ANTES de qualquer efeito (`src/lib/auth/acesso.ts`). `src/lib/actions/empresa-do-render.test.ts` (trava 9) conta as que conferem e as isentas nominais. Escrita COM filial: a empresa da filial (`empresaDaFilial`, `src/lib/escopo/empresa-da-filial.ts`, ou `aut.empresaId` de `exigirEscrita*`) |
| **uma rota que abre um registro por id** | a consulta de detalhe COM `daEmpresa(…, escolhida)`; vazia → `empresaDoRegistro` + `decidirRegistro` (`src/lib/empresa/registro.ts`): outra empresa alcançável → `<RegistroDeOutraEmpresa>` (`src/components/layout/registro-de-outra-empresa.tsx`, nenhum campo do registro), inalcançável → `notFound()`. Lote de ids: `src/lib/ativos/registro-fora-da-escolhida.ts` |
| **uma chave de `localStorage`/`sessionStorage` ou um canal de tempo real** | `chaveDeStorage(escopo, base)`/`nomeDoCanal(escopo, base)` (`src/lib/escopo/`), com o `escopo` de `useEscopoDoNavegador()` (o provider `EscopoDoNavegador`, montado no layout com o slug da escolhida; LANÇA sem provider). A WAP continua `wap:…`. `chaves-de-storage.test.ts` reprova chave montada à mão |
| **onde um cargo pode ESCREVER** | `escopoDeEscrita` (`src/lib/auth/papeis.ts`) e o campo `escopoEscrita` de `Operador` (`auth/acesso.ts`) e `Permissoes` (`components/layout/permissoes.ts`), mais `podeEscreverNoEscopo`. É outro conceito que o recorte de leitura (F57): não o use para decidir o que a tela mostra. A mensagem vem de `exigirEscritaEm`; a regra de verdade mora no Postgres |
| um slug reservado (`todas`, `geral`) | `src/lib/unidades/slugs.ts` — a única fonte desses literais em `src/lib/**` (trava por AST em `slugs.test.ts`). O `geral` de `src/lib/ajuda/registry.ts` é um homônimo sem relação |
| a regra de identidade do ativo (patrimônio + service tag) | `src/lib/ativos/identidade.ts` — espelho de `chave_identidade_ativo` (`0099`) e do índice por filial (`0091`), com trava contra o SQL do disco. As três actions de cadastro manual (`ativos.ts`, `compras.ts`, `devolucao-fornecedor.ts`) consomem a mesma consulta, e o ALCANCE da recusa é a constante `ALCANCE_DA_RECUSA_MANUAL` (todas as unidades, spec §10.2) |
| uma rota que lê `filial` da URL | chamar `recusarFilialInexistente` (`src/lib/unidades/pertinencia.ts`) antes de montar a tela — filial que não existe responde 404, desativada continua valendo. Desde a F70 ela devolve o AVISO quando a filial é de outra empresa alcançável (a página renderiza só `<RegistroDeOutraEmpresa>`) e 404 quando é inalcançável. `src/lib/unidades/rotas.test.ts` descobre a rota pelo disco e reprova se ela ler o parâmetro sem o helper |
| a chave de versão do snapshot semanal | `chaveVersao` em `src/lib/relatorios/versao-snapshot.ts`, travada contra a `unique` da `0010` e o índice da `0013` por `chave-versao-sql.test.ts`. ⚠ `ehViolacaoDeVersao` casa pelo NOME do índice (`casaConstraint`, F58 — `erros-do-banco-sql.test.ts` reprova se o nome sumir do esquema): quem recriar o índice (F65) muda os dois juntos |
| o card "Reservados" do relatório (total, chips, grupos por categoria) | `agruparReservados`/`rotuloReservados` em `src/lib/relatorios/reservados.ts` (puro; a ordem dos grupos é `CATEGORIA_ORDEM`, a mesma do card vizinho "Disponíveis por modelo") e `src/components/relatorios/lista-reservados.tsx`. A categoria vem do estado já lido, em `itensReservadosDeEstado` (`src/lib/relatorios/montagem/estoque.ts`), no campo OPCIONAL `ItemReservado.categoria?` (mantém `schema: 2`; a forma é `ITEM_RESERVADO` em `formas/relatorios-gerados.ts`). Snapshot sem o campo mostra o total e a lista corrida — nunca se relê o banco para descobri-lo (v1.71.1) |
| o selo "Sem uso" e o filtro "Uso" de Administração › Colaboradores | a REGRA mora no banco: `colaboradores_uso_efetivo()` (`0180`, `security invoker`, uma linha por cadastro, os números prontos) — mudar a regra é migration nova, com o roteiro `supabase/tests/colaborador_uso_efetivo.sql` e as mutações `v1712-*` de `scripts/db/mutacoes.mjs`. É função, e não view, porque a 7c de `empresa_no_acervo.sql` recusa view que leia `empresa_id`; a exceção nominal mora em `k_leitura_tenant` (`catalogo_policies.sql`, com as cópias). A leitura é `lerUsoDosColaboradores` em `src/lib/queries/colaboradores.ts` (forma `LEITURA_USO_COLABORADORES`, degrada para `null` sem derrubar a lista); o texto do porquê e o filtro, `src/lib/colaboradores/uso.ts`; a tela, `src/components/admin/colaboradores-tabela.tsx`. A medição só-leitura fora do banco: `scripts/colaboradores/medir-uso.mts` (v1.71.2) |
| uma nova escrita | uma Server Action em `src/lib/actions/**` + o validator Zod |
| o comportamento do import | o motor em `src/lib/import/**` (puro, testável) e/ou a RPC (migration + runbook) |
| um template de termo | `src/templates/termos/*.docx` + mapa em `src/lib/termos/` |
| **uma policy de RLS** | nova migration com o predicado na forma da emenda F59 da `MATRIZ-REGRAS.md` (`col = any (array (select public.<fn>()))`, função `setof`); o universo congelado (`k_policies_public`/`k_storage`) e, se a policy depender da linha de propósito, a exceção por ocorrência em `k_excecoes_predicado` — os dois em `supabase/tests/catalogo_policies.sql`. `policies-initplan.test.ts` diz, na mesa, o que falta |
| o schema do banco | **nova** migration em `supabase/migrations/` + `npm run db:types` **apontado para PRODUÇÃO** (`DB_TYPES_PROJECT_REF=<ref de prod>`) — a CLI **não** está linkada, e gerar do ensaio apaga do arquivo os objetos que só produção tem (F41). *(Emenda F60: quando o arquivo entra com hand-fix do estado FINAL da cadeia antes do apply — o caso da F60, cujo `drop` só vai a produção depois do deploy —, ele se confere DUAS vezes: regenerando do ENSAIO depois do apply da cadeia inteira, com o diff só para a evidência e nunca para o commit; e regenerando de PRODUÇÃO depois do `drop`, que é o arquivo que substitui o hand-fix. Regenerar de produção antes do `drop` devolveria ao tipo as assinaturas velhas. Anexo A do [`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md), entrada `0141`–`0145`.)* |
| o **rótulo** de um tipo de lançamento de item | `TIPO_LANCAMENTO_META` em `src/lib/dominio.ts`, e só ali — o diálogo, o filtro, o histórico, o relatório, o CSV e a ajuda derivam dele. Os **valores** do enum são imutáveis (renomeá-los reescreveria a leitura do histórico) |
| **quanto** um lançamento de item grava | as RPCs da `0126` (`criar_movimentacao_com_itens`, `resolver_pendencias_item_com_lancamentos`, `lancar_itens_lote`) — a partição da quantidade é do **Postgres**, sob a trava; `src/lib/itens/regularizacao.ts` é o espelho puro dela, para a tela **prever**, nunca para decidir |
| **como um número de item é MOSTRADO** | `src/lib/itens/lista.ts` — `emUsoDoSaldo` (a coluna "Em uso", derivada das quatro que `rel_saldo_itens_filiais` devolve — o nível do total ou a linha da filial, §8), `saldoDoRecorte` (o recorte de filial) e `montarLinhasDeItem`. A tela, a linha expansível e o CSV leem as **mesmas** funções: divergir deixou de ser possível |
| a lista, os filtros ou a paginação de `/itens` | `src/app/(app)/itens/page.tsx` + `itens-filtros.tsx` + `itens-table.tsx`, no padrão de `/ativos`. Parser de URL vem de `src/lib/url-params.ts` (fonte única) e a paginação reusa `AtivosPaginacao` |
| o histórico de lançamentos de item | `src/app/(app)/itens/historico/` — rota própria desde a F42. Os filtros são `historico-filtros.tsx` (inclusive o de filial) e a grade é `historico-lancamentos.tsx` |
| uma rota nova no grupo `(app)` | a rota **e** três lugares que a tornam achável, no MESMO commit: `sidebar-nav.tsx`, `paleta-comandos.tsx` e `src/lib/ajuda/conteudo/mapa-das-telas.ts`. Mais a matriz `COBERTURA` de `src/lib/ajuda/registry.test.ts`, que derruba o `npm run test` se a rota não apontar para uma página de ajuda. *(F60:)* E `export const maxDuration = 60` na `page.tsx`, com o motivo — 300 só se a página hospedar Server Action que cresce com o acervo inteiro (hoje `admin/importar` e `dev/destrutivo`), porque o teto da página vale também para as Server Actions dela |
| **a porta pública do visualizador** (rotas, cookie, destino pós-senha, o aviso do ao vivo) | `src/app/r/[empresa]/relatorios/**` (a entrada em `acesso/page.tsx`; o grupo `(sessao)` com o layout reduzido e as páginas dos gerados) e `src/lib/auth/porta-rotas.ts` (o módulo-folha: slug, cookie `wap_porta`, `caminhoDaPorta`, `destinoNaPorta`, o 308 de `/relatorios/**`). A sessão sai de `src/lib/relatorios/porta-sessao.ts`; o proxy (`src/lib/supabase/proxy.ts`) deixa `/r/**` passar e faz o 308 dos endereços antigos (o cookie antigo `wap_view` saiu na F68B e nada mais o lê) |
| **a entrada por senha / a fala com o banco sem sessão** | `src/lib/actions/porta.ts` (`entrarNaPorta`, `sairDaPorta`) → `src/lib/supabase/publico.ts` (`abrirPorta`/`pedirPorta`, o client com a chave `anon`, sem cookie e sem service role) → as funções `relatorio_publico_abrir`/`relatorio_publico_dados` (`0212`; a senha é conferida, com bcrypt, DENTRO do banco). Função nova de `anon` é recusada por `k_secdef_anon` (`catalogo_secdef.sql`) |
| **o que o visualizador vê (a lista branca)** | `src/lib/relatorios/lista-branca-porta.ts` — os campos que saem, `CAMPOS_QUE_NAO_SAEM` (nome de pessoa nunca) e a conferência `cabeNaLista`; o espelho no banco é a projeção da `0212`. Campo novo no relatório gerado não aparece para o visualizador até entrar na lista, dos dois lados |
| **a gestão das senhas de acesso** | `src/lib/actions/senhas.ts` + a tela `admin/senhas`, que chamam as funções do banco por empresa (`0211`) com a sessão de quem clicou — nunca service role; o link devolvido ao criar a senha (`url`) aponta a porta da empresa. Não há mais hash no app (o módulo antigo de sessão por senha saiu na F68) |
| **quem vê cada versão** (`/versoes`) | `src/lib/versoes/visiveis.ts` (o filtro puro, `versoesVisiveis`) · `src/lib/queries/versoes.ts` (`versoesVisiveisDesde`, cache do request, falha fecha) com a forma `LEITURA_VERSOES_VISIVEIS_DESDE` (`src/lib/queries/formas/versoes.ts`) + a função `versoes_visiveis_desde` (`0248`; a regra da origem: a empresa de origem vê a lista inteira, as demais veem desde o dia em que foram criadas) · `src/app/(app)/versoes/page.tsx` (a página e o estado vazio; a plataforma não chama a função e vê tudo) · a emenda F71 da `MATRIZ-REGRAS.md`. A entrada nova de `registry.ts` segue a regra 8 do `CLAUDE.md` e a linguagem neutra de `registry.test.ts` |
| **escrever na ajuda sobre a empresa** | `src/lib/ajuda/conteudo/*.ts`, **sem nome de empresa** (`sem-empresa.test.ts`; a regra contada de `sem-sigla.test.ts`): "da empresa", "da sua empresa". O rótulo citado entre aspas é o que o componente mostra na tela. Domínios de login: "a aba Domínios" de Administração › Usuários, nunca a lista |
| **o que o operador vê numa tela** | a tela **e** a página correspondente da documentação (§11) |

## 11. Documentação do operador (`/ajuda`) — e como mantê-la

Mapa vivo, sitemap e matriz de cobertura: [`PLANO-AJUDA.md`](PLANO-AJUDA.md).

Nasceu na F6B como **uma página** e virou, na **F20**, uma seção multi-página organizada por
intenção — **Comece aqui · Como fazer · Consultar · Resolver** —, no mesmo repositório e dentro do
app. Motivo de não ser site/repo separado: a **regra de ouro** (rótulo e vocabulário **derivados**,
nunca copiados) só funciona no mesmo build.

```
src/lib/ajuda/
  tipos.ts       # blocos + PaginaAjuda — único módulo SEM import server-only
  derivacao.ts   # a regra de ouro: verbetes vindos de dominio.ts/validators
  conteudo/*.ts  # uma página por arquivo (prosa + derivação, sem JSX)
  registry.ts    # PAGINAS/CATEGORIAS — fonte única de rotas, índice, busca e testes
  indice.ts      # busca (funções puras) + projeção leve para a paleta Ctrl+K
  legado.ts      # âncoras antigas + visão de compatibilidade (ver abaixo)
```

Rotas: `/ajuda` (índice + busca), `/ajuda/[slug]` (`generateStaticParams` do registry) e
`/ajuda/manual` (tudo numa página, para ler e imprimir).

**Três invariantes que não afrouxam:**

1. **Só-servidor.** `registry.ts` e os módulos de conteúdo arrastam as constantes reais e o
   PapaParse. Client Component **nunca** importa o conteúdo — recebe por prop o que o servidor
   serializar (`indicePaleta()`, usado pela paleta `Ctrl+K` no `(app)/layout.tsx`). Para tipos, use
   `tipos.ts`.
2. **Nada se perde.** Cada página declara `legado: [...]` com as seções da ajuda antiga que herdou;
   `legado.ts` remonta aquelas 10 seções e o **`conteudo.test.ts` original (F9→F18) roda sobre elas
   sem uma linha alterada**. Apagar uma frase do manual antigo quebra o build de testes.
3. **Nenhum endereço antigo quebra.** `DESTINO_LEGADO` mapeia todo `/ajuda#<id>` para o destino
   novo (lista branca, resolvida no cliente — hash não chega ao servidor). **Linha nunca se remove
   desse mapa**; slug que mudar ganha entrada nova.

**Regra permanente — toda ordem que mudar comportamento visível ao operador atualiza a página
correspondente na mesma entrega.** O que o build cobra sozinho:

- valor novo num enum (status, tipo, grupo, campo) → o `Record<Enum, string>` de prosa **não
  compila** sem o texto;
- teto/limite/rótulo → é derivado; não há o que digitar;
- **rota nova** sem linha na matriz de cobertura → `registry.test.ts` falha (ou exige uma isenção
  **com motivo escrito**);
- `LinkAjuda` apontando para página inexistente, referência cruzada quebrada, âncora duplicada,
  página fora do índice de busca, jargão de dev, promessa de futuro ou patrimônio não fictício no
  texto → teste falha;
- página nova sem entrada no `smoke-prod.mjs` → `smoke-ajuda.test.ts` falha.

O que **não** é automático e continua sendo trabalho de quem entrega a fase: a **prosa** do fluxo
novo, os rótulos citados entre aspas e a decisão de qual página recebe a matéria.
