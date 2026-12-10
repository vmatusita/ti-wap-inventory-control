# ADR-002 — Cargos, permissões e controle de usuários

**Status:** **aceito** · 29/07/2026 (proposto e aprovado pelo Johnny no mesmo dia; executado pela ordem de serviço [`prompts/F21-papeis-ultracode.md`](prompts/F21-papeis-ultracode.md))
**Estado em 10/12/2026:** em vigor **com emendas** — as seções §13 a §28 (F22 a F72B), cada uma com o status próprio, mudaram o que o corpo original (§1–§12) e a §13/§14 dizem: o cargo mora por empresa (§15), as policies recortam a leitura pela empresa (§16) e, desde a F72, a leitura é o recorte sozinho, sem o piso `papel_atual()` (§27) e, desde a F72B, também a escrita e o `/admin` decidem só pelo conjunto do cargo da empresa, sem cargo sem empresa no banco (§28), a plataforma fica fora de `membros` (§23), e o admin tira a pessoa da empresa encerrando o vínculo, enquanto os domínios de login são mexidos só pela plataforma (§26). Onde uma emenda contradiz o corpo, vale a emenda mais recente.
**Sucede:** a emenda de 22/07/2026 da **[ADR-001](ADR-001-rls-por-filial.md)** previu exatamente este passo — *"se um dia surgir a necessidade de um operador com poderes menores, isso é um ADR novo sobre papéis, que a spec §3 hoje proíbe"*. A necessidade surgiu (decisão do Johnny, 29/07/2026); este é o ADR novo. A ADR-001 **continua valendo** no que decidiu sobre **leitura** (operador vê todas as filiais) e sobre o caminho do visualizador por senha.
**Contexto do plano de dívida técnica:** item **M** de [`DIVIDA-TECNICA.md`](DIVIDA-TECNICA.md) — a migration `0059` registrou que mexer no modelo de acesso "exige ADR". Este é ele.

> **Nota de proveniência (30/07/2026 — execução da F21).** Este arquivo foi **materializado no repositório durante a execução da F21**: a ordem o citava como pré-leitura (`docs/ADR-002-papeis-e-permissoes.md`), mas ele existia apenas fora do repo (vault do Johnny). O conteúdo abaixo é o da proposta aprovada, com **três correções factuais** que a medição direta dos bancos derrubou — marcadas com ⚠ **corrigido na execução** e registradas em [`DECISOES.md`](DECISOES.md). Onde a proposta e a ordem divergem, **a ordem manda** (regra do próprio cabeçalho da F21).

## 1. Resumo executivo

Hoje **todo logado pode tudo**: qualquer operador convida usuários, revoga senhas de relatório, desativa filiais, estorna, e roda o import "Substituir tudo" — a operação mais destrutiva do sistema. Não existe como **desligar** um usuário, nem trilha de quem fez ações administrativas.

Este ADR cria três cargos com hierarquia (**Admin ⊃ Operador ⊃ Consulta**), um **vínculo de filiais de escrita** por operador (todos continuam **vendo** as filiais; escrever, só onde tem vínculo — no mínimo uma), **desativação imediata de usuário** e **auditoria de ações administrativas**. Tudo com o que já está pago: Supabase Free + Vercel + Postgres + código. Nenhuma lib nova, nenhum serviço novo, nenhum recurso pago.

## 2. Onde estamos hoje (diagnóstico)

O modelo atual (spec §3) tem duas portas: **operador** (login Supabase restrito aos domínios `@wap.ind.br`, `@stefanini.com`, `@latam.stefanini.com`, nível único) e **visualizador** (senha de acesso → cookie assinado, só `/relatorios/**`). A base é sólida — trigger que barra domínio no banco (`0041`), sessão de 24h, anti-prefetch de convite, scrypt + rate limit nas senhas (`0025`), RPCs endurecidas (`0040`, `0056`) — mas a autorização parou no "está logado?":

- RLS de todas as tabelas de negócio é `using (true)` para `authenticated` (`0005`, consolidada na `0059`). O próprio código chama isso de "item M da dívida técnica".
- As Server Actions só checam sessão (`idOperador`), nunca *quem* é.
- `/admin/**` inteiro (usuários, senhas, filiais, motivos, itens, kits, **importar**) está aberto a qualquer logado.
- ⚠ **corrigido na execução:** a proposta afirmava que *"qualquer logado lê os hashes das senhas de acesso (`senhas_acesso` tem select `true`)"*. **Falso.** A migration **`0012`** (achado da revisão da F3) já dropou **as duas** policies de `senhas_acesso`; com RLS habilitada e **zero policies**, `anon` e `authenticated` não leem nem escrevem — só a service role. Medido nos dois bancos em 29/07/2026: `senhas_acesso` = **0 policies**. O endurecimento pedido **já estava feito, e mais forte do que o ADR pedia** — ver §4.1.
- Não há desativação de usuário: quem saiu da equipe continua entrando até alguém apagar a conta à mão no painel do Supabase.
- Não há registro de quem convidou, revogou senha, mudou cadastro.

## 3. O modelo

Três cargos, hierarquia estrita, e um vínculo de escrita por filial *(a F22 acrescentou um quarto cargo no topo — **Dev**, coluna da esquerda; ver §13)*:

| Capacidade | Dev | Admin | Operador | Consulta |
|---|---|---|---|---|
| Ver todas as telas e todas as filiais (listas, fichas, relatórios, dashboards) | ✓ | ✓ | ✓ | ✓ |
| Exportar CSV | ✓ | ✓ | ✓ | ✓ *(parâmetro §10.3 = sim)* |
| Registrar movimentações, compras, devolução a fornecedor, trocas | todas as filiais | todas as filiais | **filiais vinculadas** | — |
| Lançar itens por quantidade | todas | todas | vinculadas | — |
| Editar ativo, corrigir patrimônio, service tag, anotar | todas | todas | vinculadas | — |
| Resolver pendências | todas | todas | vinculadas | — |
| Gerar termos de responsabilidade/devolução | todas | todas | vinculadas | — |
| Estornar (ativos e itens) | ✓ | ✓ | vinculadas *(parâmetro §10.1 = sim)* | — |
| Gerar/congelar snapshot de relatório | ✓ | ✓ | ✓ | — |
| Administração: usuários, senhas de acesso, filiais, motivos, kits, tipos de item | ✓ | ✓ | — | — |
| Catálogo de itens: **criar** | ✓ | ✓ | ✓ *(F41 — inline no fluxo)* | — |
| Catálogo de itens: editar, desativar, apagar | ✓ | ✓ | — | — |
| Import de startup ("Substituir tudo") | ✓ | ✓ | — | — |
| **Gestão de conta**: trocar e-mail, apagar conta, encerrar sessões (F22) | ✓ | — | — | — |
| **Conceder/revogar o cargo Dev**, e agir sobre quem é Dev (F22) | ✓ | — | — | — |
| **Área `/dev`**: diagnóstico, checagens de integridade, auditoria completa, manutenção (F22) | ✓ | — | — | — |

O **vínculo de filiais** vale só para escrita e só para o cargo Operador: todo operador tem no mínimo uma filial vinculada (a UI impede salvar com zero; no banco, zero vínculo simplesmente fecha toda escrita — **falha segura**). Admin escreve em todas sem precisar de vínculo; Consulta não escreve em lugar nenhum. Na transferência entre filiais, o operador precisa de vínculo na filial de **origem**; o destino é livre (enviar para outra filial é o fluxo normal — quem recebe é outro operador), conforme o parâmetro §10.2.

O que **não muda**: leitura ampla para todo logado **ATIVO** (é o que a ADR-001 sustentou — o recorte que faz sentido aqui é por papel na *escrita*, não por filial na *leitura*), o visualizador por senha dos relatórios (fica exatamente como está), a imutabilidade de movimentações e lançamentos, os domínios de login e o convite como único caminho de entrada.

> ⚠ **Emenda de 30/07/2026 (F22 — o quarto cargo).** A hierarquia passou a ser **dev ⊃ admin ⊃ operador ⊃ consulta**. O dev faz tudo que o admin faz (e a maior parte disso ele herda **sem policy nova**, porque `e_admin()` passou a significar "nível administrador"), mais a gestão de conta que só existia no painel do Supabase, e é intocável por quem está abaixo dele. Nada do que este ADR decidiu para admin/operador/consulta muda. Detalhes, motivos e consequências no **§13**.

> ⚠ **Emenda de 30/07/2026 (migration `0070`).** A leitura segue ampla *por cargo* e *por filial* — `consulta` lê o app inteiro, `operador` lê as cinco filiais —, mas ganhou um **piso**: perfil desativado não lê mais nada. O texto original dizia "todo logado LÊ tudo", e isso era literalmente verdade demais: `ativo = false` fechava só a ESCRITA, e o access token de quem foi desligado continua valendo ~1h, tempo em que o acervo inteiro saía por `GET /rest/v1/ativos?select=*` com a anon key do bundle. As 5 views (`security_invoker = true`) e as 7 RPCs `rel_*` (invoker) derivavam o mesmo vazamento. O piso é `papel_atual() is not null` nas 13 policies de SELECT de `public` e no SELECT do bucket `termos`. Ver `docs/DECISOES.md` (2026-07-30).

## 4. Como funciona por baixo (arquitetura)

A regra crítica continua vivendo no Postgres — a UI segue sendo a segunda linha, nunca a única (doutrina do CLAUDE.md). Três camadas, da mais dura para a mais amigável:

**Camada 1 — banco (a que vale).** `profiles` ganha `papel` (`enum papel_usuario: 'admin' | 'operador' | 'consulta'`, default `'operador'`) e `ativo boolean not null default true`. Nova tabela `operador_filiais (usuario_id, filial_id)` com PK composta. Três funções `security definer`, `stable`, com `search_path` fixo e `revoke` de `public`/`anon` (padrão das `0024`/`0038`/`0041`):

```sql
public.papel_atual()  -- papel do usuário logado; NULL se sem perfil OU ativo = false
public.e_admin()      -- papel_atual() = 'admin'
public.pode_escrever_filial(fid smallint)
  -- admin → true · operador → existe vínculo em operador_filiais · consulta/inativo → false
```

> ⚠ **Emenda de 30/07/2026 (F22, migrations `0071`–`0074`).** O enum ganhou `'dev'` (`add value ... before 'admin'`, para manter "ordem dos labels = ordem de força") e as funções acima passaram a ser **quatro**: `papel_atual()` também devolve NULL para perfil **arquivado** (`excluido_em is not null`, `0073`); **`e_admin()` deixou de significar "o cargo é admin" e passou a significar "o cargo é de NÍVEL administrador"** (`in ('admin','dev')`) — é essa redefinição que faz as ~20 policies de `/admin` e a guarda da RPC do import herdarem o dev **sem serem reescritas**; entram `e_dev()` (`= 'dev'`) e `pode_escrever()` ("escreve algo no acervo", espelho de `podeEscrever()` do app); e `pode_escrever_filial()` trata dev como admin. A herança tinha **dois buracos**, tapados na `0072`: `pode_escrever_filial()` não chamava `e_admin()` (tinha o seu próprio `= 'admin'`), e **cinco** policies gateavam por lista literal `papel_atual() in ('admin','operador')` — `anotacoes`, `relatorios_gerados` e as três de escrita do bucket `termos` —, que redefinição de função nenhuma alcança; as cinco passaram a chamar `pode_escrever()`, de modo que o quinto cargo, se houver, é uma linha. Ver **§13**.

> ⚠ **Emenda de 22/09/2026 (F62, migrations `0152`–`0158`).** O cargo e o `ativo` saíram de `profiles` e foram para
> **`membros (empresa_id, profile_id, papel, ativo)`** — uma linha por empresa em que a pessoa trabalha; `profiles.papel`/
> `ativo` ficaram **congelados** (legado, rede de reversão). `papel_atual()` continua sem parâmetro: é a **ponte**, que
> responde pela membership na empresa legada (a WAP). `operador_filiais` passou a ser o vínculo da **membership**
> (`membro_id`, `empresa_id`, FKs compostas). A escolha de fundo deste §4 continua valendo — cargo em TABELA consultada
> a cada request, nunca em claim do JWT — e ficou mais necessária com várias empresas. Ver **§15**.

> ⚠ **Emenda de 31/08/2026 (F41, migration `0125`).** `itens` deixou de ser cadastro de admin **no
> INSERT**: a policy passou de `e_admin()` para `pode_escrever()`. Com isso são **DOIS** os cadastros
> em que o operador insere — `colaboradores` (F37/D5) e `itens` —, e a razão é a mesma, palavra por
> palavra: é ele quem cadastra a pessoa e o acessório **inline no meio da movimentação**, e exigir
> admin ali quebra o fluxo na mão dele. O custo de não abrir estava medido: a maioria dos itens do
> acervo sequer estava cadastrada.
>
> **A abertura é cirúrgica, e o contraste importa.** Só o INSERT mudou: `admin atualiza` e
> `admin apaga` seguem `e_admin()` — criar, sim; editar e desativar, não, exatamente como em
> colaborador. E `tipos_item` (`0114`) **continua** `e_admin()` no INSERT, de propósito: tipo é
> VOCABULÁRIO administrado, item é CADASTRO OPERACIONAL que nasce no fluxo. As três camadas seguem
> alinhadas — policy `pode_escrever()`, guarda `exigirPapel(…, 'operador')` em `criarItemInline`, e
> a tela oferecendo "Cadastrar" a quem escreve.
>
> O par de cenários que trava isso está em `supabase/tests/papeis_rls.sql`: **3c** (o operador CRIA)
> e **3c-quater** (o operador NÃO edita — 0 linhas, no molde do 3c-ter). O 3c dizia o contrário até a
> véspera, e virou porque a REGRA virou; ata em `docs/DECISOES.md`.

As policies novas substituem as `using (true)` — sempre com a função embrulhada em `(select ...)`, o padrão initplan que a `0059` instituiu (avaliada uma vez por statement; custo ~zero na escala do banco, ~3 mil linhas na maior tabela). Mapa por tabela — os **verbos não mudam** (o que era insert-only continua insert-only), muda só o *quem*:

> **Nota de emenda (F59, 16/09/2026).** O "sempre embrulhada" vale para função **sem dado da linha** (`papel_atual()`, `e_admin()`, `pode_escrever()`): aí o `(select …)` vira `InitPlan`. Para função que **recebe** a linha — as da tabela abaixo —, embrulhar não iça nada: vira sub-select correlacionado, avaliado por linha (medido: `SubPlan` com um loop por linha). A régua vigente é a **emenda F59 da `MATRIZ-REGRAS.md`** (R-ACC-63 em diante), e as ocorrências de hoje que dependem da linha estão declaradas, uma a uma, em `supabase/tests/catalogo_policies.sql` (`k_excecoes_predicado`).

| Tabela | Leitura | Escrita |
|---|---|---|
| `ativos` | logado ativo | insert/update: `pode_escrever_filial(filial_id)` |
| `movimentacoes` | logado ativo | ⚠ insert: `pode_escrever_filial(filial_id)` **E** `pode_escrever_filial(snapshot_anterior->>'filial_id')` — ver §4.4 (imutável como hoje) |
| `lancamentos_item` | logado ativo | ⚠ insert: `pode_escrever_filial(filial_id)` **E** `estorno_item_coerente(estorna_id, filial_id, item_id)` — ver §4.4 (imutável como hoje) |
| `pendencias_item` | logado ativo | update (resolver): `pode_escrever_filial(filial_id)` |
| `anotacoes`, `relatorios_gerados` | logado ativo | papel ∈ {admin, operador} → **`pode_escrever()`** desde a `0072` (inclui dev) |
| `termos_gerados` | logado ativo | ⚠ `pode_escrever_termo(ativo_ids)` (a filial dos ativos, LIDA do banco) **E**, só na WITH CHECK, `termo_ancora_coerente(movimentacao_ids, ativo_ids)` + `arquivo_path = id‖'.docx'` — ver §4.4 (`0069`) |
| `storage.objects` bucket `termos` | logado ativo | ⚠ cargo ∈ {admin, operador} → **`pode_escrever()`** (`0072`) **E** `pode_escrever_arquivo_termo(name)` (`0069`) |
| `filiais`, `motivos`, `kits_modelos`, `tipos_item` | logado ativo | `e_admin()` |
| `itens` (catálogo) | logado ativo | ⚠ **insert: `pode_escrever()`** desde a F41 (`0125`); update/delete: `e_admin()` — ver a emenda do §4 |
| `senhas_acesso` | ⚠ **service role apenas** (ver §4.1) | ⚠ **service role apenas** |
| `import_logs` | `e_admin()` (condição da ordem verificada — ver §4.2) | como está (RPCs) |
| `profiles` | logado ativo | update do próprio: **só colunas `primeiro_nome`/`sobrenome`** via grant de coluna; `papel`/`ativo` ⚠ **só pelas RPCs de gestão** desde a `0074` (era o service role), com o trigger `profiles_guarda_dev` (`0073`) recusando todo o resto — inclusive o service role |
| `operador_filiais` | logado ativo | nenhuma policy — ⚠ desde a `0074`, pela RPC `definir_vinculos_usuario` (era o service role) |
| `eventos_admin` (nova) | `e_admin()` (passou a incluir dev) | nenhuma policy (só service role) |

### 4.1 ⚠ `senhas_acesso`: já fechada, e mais do que o pedido

A proposta pedia `leitura E escrita e_admin()`. A medição (§2) mostrou que a tabela já está em **deny-all para `anon`/`authenticated`** desde a `0012` — só a service role chega nela, e **todo** o app já a trata server-side com o client administrativo. **Trocar isso por `e_admin()` seria afrouxar**: abriria a coluna `hash` para o client de sessão de um admin, reintroduzindo exatamente o vetor de brute-force offline que a `0012` fechou (RLS é row-level, não column-level).

**Decisão da execução:** **manter zero policies**. O critério de aceitação 6 da ordem ("`senhas_acesso` ilegível para não-admin") fica satisfeito *a fortiori* — é ilegível para **todos** os papéis via PostgREST, inclusive admin. O controle de quem gerencia senhas passa a ser feito na camada de action (`exigirAdmin()`) + rota, que é onde ele pode existir sem expor o hash. Registrado em [`DECISOES.md`](DECISOES.md).

### 4.2 `import_logs`: leitura restrita a admin (condição verificada)

A ordem condicionava restringir a leitura a `e_admin()` a *"SE nenhuma view/tela fora de `/admin/importar` a consome"*. **A condição se cumpre**, medido em 29/07/2026:

- **Nenhuma view** do banco referencia `import_logs` (`pg_views` + grep nas migrations — as duas únicas menções fora da `0031` são comentários na `0033`).
- **Dois** consumidores de leitura no código, ambos com o client de sessão e ambos dentro da superfície `/admin/importar`: `listarImportLogs` ([src/lib/queries/import-logs.ts:280](../src/lib/queries/import-logs.ts)), importado só por `src/app/(app)/admin/importar/page.tsx`; e `urlBackup` ([src/lib/actions/importar.ts:444](../src/lib/actions/importar.ts)), chamado só por `src/components/admin/importar/baixar-backup-button.tsx` e `importar-wizard.tsx`.

Logo a leitura passa a `e_admin()`, coerente com o resto de `/admin/**`. A **escrita** continua como está (só pelas RPCs).

### 4.3 Dois pontos que uma implementação apressada erraria

1. ⚠ **corrigido na execução — esta era a premissa mais errada do ADR.** O texto original dizia: *"o trigger `aplicar_movimentacao` é `security definer` de propósito, então **gatear o INSERT de `movimentacoes` basta**"*. A primeira metade é verdadeira e importante (é por ela que o efeito derivado no ativo, e o INSERT em `pendencias_item` da F18, continuam funcionando com RLS restrita). A segunda **não segue dela** — e é justamente por o trigger ser `definer` que ela é perigosa. Ver **§4.4**: gatear só o INSERT de `movimentacoes` **não basta**, porque a coluna gateada é escolhida por quem escreve.
2. As **RPCs `security definer` que escrevem** passam por fora das policies e precisam de guarda interna. ⚠ **corrigido na execução:** a auditoria de `pg_proc` nos dois bancos mostrou que, das RPCs de escrita, **`criar_compra_lote` e `devolver_ao_fornecedor` são `security INVOKER`** (`prosecdef = false`) — logo já estão sujeitas às policies novas, sem bypass. A **única** RPC `security definer` que escreve e é executável por `authenticated` é **`importar_ativos_substituir`**, que recebe a guarda `e_admin()`. As demais secdef (`aplicar_movimentacao`, `handle_new_user`, `registrar_tentativa_senha`) são triggers/internas sem `execute` para `authenticated`. A guarda em `criar_compra_lote` é acrescentada de todo modo — **cinto e suspensório**, pela mensagem de erro em pt-BR antes de o RLS recusar em SQLSTATE cru.

### 4.4 ⚠ Não gateie a coluna que o escritor escolhe (a lição que custou duas migrations)

Acrescentado **depois** da revisão adversarial da F21, porque o desenho original errou aqui e o erro chegou a ser aplicado em produção antes de ser encontrado.

A regra que o §4 dava — *"a policy de escrita olha `pode_escrever_filial(filial_id)`"* — parece uniforme, mas **só é correta quando `filial_id` É o objeto da escrita**. Quando ele é apenas um *rótulo* que o cliente informa sobre outra entidade, gateá-lo é o padrão do **deputado confuso**: a policy confere um dado que o próprio atacante escolheu.

| Tabela | `filial_id` é… | Predicado suficiente? |
|---|---|---|
| `lancamentos_item` | **o objeto** — o saldo daquela filial é o que muda | Sim para o saldo. **Não** para `estorna_id`, que é ponteiro livre para outra linha → `estorno_item_coerente(...)` (`0068`) |
| `ativos` | **o objeto** — a linha gateada é a que muda | Sim (USING + WITH CHECK) |
| `movimentacoes` | **um rótulo**: o objeto real é o ATIVO, cuja filial é outro fato do banco | **Não.** Precisa também da filial de ORIGEM lida do banco → `snapshot_anterior->>'filial_id'` (`0067`) |

**O exploit, reproduzido no ensaio** (operador vinculado só à filial 1, ativo na filial 2): `insert into movimentacoes (ativo_id=<ativo da f2>, tipo='transferencia', filial_id=1, filial_destino_id=1)` foi **aceito** — e o trigger `security definer`, que por design escreve em `ativos` sem passar por policy, **moveu o ativo para a filial 1**. A partir daí toda escrita nele era legítima. Variantes: `ajuste` com `status_resultante='descartado'`, e `saida` trocando o detentor.

**A fonte confiável, quando ela existe, é o que o BANCO já leu.** `aplicar_movimentacao` preenche `new.snapshot_anterior` a partir de `select * into v_ativo from ativos where id = new.ativo_id for update` — sob lock, e **sobrescrevendo** o que o cliente tenha mandado nesse campo. Usar `exists (select ... from ativos ...)` **não** serve: naquele ponto o trigger já moveu o ativo, e o `exists` recusaria a transferência legítima que o §10.2 autoriza. A ordem de avaliação (BEFORE trigger → WITH CHECK) foi confirmada por teste.

**Ao escrever a próxima policy de escrita, pergunte:** *o dado que eu estou gateando é o que muda, ou é o que o escritor diz sobre outra coisa que muda?* Se for o segundo, gateie também a outra coisa — lida do banco, nunca do payload.

**Por que o papel mora em `profiles` e não no JWT** (alternativa considerada e rejeitada): o caminho "custom claims no token" é mais rápido por request, mas rebaixamento/desativação só valeria no próximo refresh do token (até ~1h). O projeto tem doutrina explícita de revogação **no request seguinte** (senhas de acesso, OS-F3 3.9.3) — com o papel lido do banco via função, **rebaixar ou desativar alguém vale na próxima requisição**. Na escala de ~dezena de usuários, a diferença de performance é irrelevante.

## 5. Controle de usuários (a parte de gestão)

`/admin/usuarios` deixa de ser só "gerar convite" e vira gestão de verdade:

- **Convidar** escolhendo cargo e filiais de escrita (mínimo 1 quando Operador). O convite continua por link copiável (decisão de custo R$ 0 da F6); após o `generateLink`, **a mesma action** grava papel e vínculos via service role. O papel **nunca** vem de `raw_user_meta_data` — o usuário edita o próprio metadata via `auth.updateUser`, então não é canal confiável.
- **Editar** cargo e vínculos de quem já existe.
- **Desativar/reativar** na hora: `profiles.ativo = false` + ban no Supabase Auth (`ban_duration`). O ban impede novo login; o `ativo = false` derruba **imediatamente** quem já está com sessão aberta, porque `papel_atual()` devolve NULL e toda policy fecha — mesma filosofia da revogação de senha de acesso.
- **Proteções**: ninguém rebaixa nem desativa a si mesmo; o último admin ativo não pode ser rebaixado/desativado (sem isso, um clique errado tranca o sistema inteiro).
- **Auditoria**: tabela `eventos_admin` (insert-only, via service role) registrando convite gerado/reenviado, papel alterado, vínculos alterados, usuário (des)ativado, senha de acesso criada/revogada/renomeada, import executado — quem, quando, o quê. Visível só para admin, numa aba simples da tela de usuários.

## 6. Rollout sem susto (e sem trancar ninguém)

A migração de dados é o truque que torna o deploy um não-evento: o backfill marca **todos os usuários existentes como `admin` com vínculo em todas as filiais ativas** — ou seja, no dia do deploy o comportamento é *idêntico* ao de hoje, ninguém perde acesso, nada quebra. Depois, o Johnny (na tela nova) rebaixa quem deve ser Operador/Consulta e ajusta vínculos, no seu tempo.

Ordem de aplicação: migrations primeiro (ensaio → produção, caminho A do runbook), app depois; reversão é recriar as policies antigas (documentado na própria migration, como a `0059` fez).

## 7. Custo: R$ 0, item a item

Tudo aqui é migration SQL + código TypeScript no repositório que já existe: RLS, funções, enum, tabelas, telas — Postgres e Next.js, já pagos (Supabase Free + Vercel). Nenhuma dependência nova (a stack fechada do CLAUDE.md permanece intacta), nenhum serviço novo, nenhum plano pago. O extra opcional de MFA também é grátis: a doc oficial do Supabase confirma que o **MFA TOTP (app autenticador) é "free to use" e vem habilitado em todos os projetos** — só o MFA por SMS é pago, e fica fora. A política de senha mínima é configuração do painel (grátis, sem código).

## 8. Extras recomendados (fase 2, backlog — também R$ 0)

Não entram na F21 para não inchá-la, mas ficam registrados: **MFA TOTP opcional para admins** (telas de enrolar/desafiar via API nativa do Supabase); **senha mínima mais forte** no painel de Auth (ex.: 10+ caracteres); **revisão periódica de acessos** — uma olhada trimestral em `eventos_admin` + lista de usuários ativos, que a própria tela nova viabiliza; e o item que a ADR-001 apontou como o risco real, que segue de pé e independente desta fase: **tirar o service_role do caminho do visualizador** (servir as leituras do relatório por cliente anon + policies de SELECT derivadas do escopo do cookie).

## 9. Alternativas consideradas e rejeitadas

**Custom claims no JWT** — rejeitada pela latência de revogação (§4). **Matriz fina de permissões por usuário** (pode importar, pode estornar…) — rejeitada: para uma equipe pequena, multiplica telas, testes e estados possíveis sem ganho real; os 3 cargos cobrem os casos e a matriz pode nascer depois *por cima* deles se um dia faltar. **Restringir leitura por filial** — rejeitada por decisão do Johnny (todos veem tudo; relatórios consolidados dependem disso). **SSO/SAML corporativo** — recurso pago/enterprise, fora por custo. **MFA por SMS** — pago, fora; o TOTP grátis cobre.

## 10. Parâmetros da execução (fixados pelo Johnny no §0 da ordem F21)

1. `ESTORNO_OPERADOR = sim` — operador estorna nas filiais vinculadas (estorno já é restrito à última movimentação e é a correção normal do dia a dia).
2. `TRANSFERENCIA_EXIGE_VINCULO_DESTINO = nao` — origem vinculada basta.
3. `CONSULTA_EXPORTA_CSV = sim` — exportar é leitura.
4. `BACKFILL = admin` — todos os existentes → `admin` com todas as filiais (§6).

## 11. Consequências

- **Positivas:** a autorização deixa de parar no "está logado?"; `/admin/**` e o import destrutivo ficam restritos; existe desligar-usuário com efeito no request seguinte; existe trilha de auditoria; o item **M** da dívida técnica sai de "aberto por decisão" para "resolvido no que importava" (escrita), mantendo a leitura aberta como a ADR-001 decidiu.
- **Negativas / a aceitar:** mais superfície de policy para manter (cada tabela de escrita nova precisa nascer com a policy certa — o roteiro `supabase/tests/papeis_rls.sql` é a rede); o WARN `rls_policy_always_true` do advisor **continua**, agora só nas policies de **leitura**, e segue por-design (ADR-001); dois lugares passam a ter de concordar (RLS e action) — divergência entre eles é bug, e o roteiro SQL + os testes cobrem.
- **Neutro:** o visualizador por senha e a máquina de estados não são tocados.

## 12. Impacto em documentos

Spec §3 e CLAUDE.md ("Modelo de acesso… NUNCA criar roles/papéis") reescritos para o modelo novo; este ADR-002 nasce **aceito** e a ADR-001 ganha nota de sucessão no ponto "papéis"; registro em [`DECISOES.md`](DECISOES.md); páginas de ajuda `usuarios-e-senhas`, `acesso-e-sessoes`, `administracao` e `mapa-das-telas` atualizadas (e seus testes de conteúdo, que são rigorosos); `README.md`/`CHANGELOG.md` no encerramento; `database.ts` regenerado; seeds fictícios com papéis variados; roteiro SQL novo `supabase/tests/papeis_rls.sql` no padrão auto-verificável da pasta.

## 13. Emenda: Cargo dev — 30/07/2026

**Status:** aceito · 30/07/2026 (decisão do Victor; executada pela ordem [`prompts/F22-cargo-dev-ultracode.md`](prompts/F22-cargo-dev-ultracode.md), migrations `0071`–`0078`). Esta seção **acrescenta** um cargo ao modelo do §3; nada do que este ADR decidiu para admin, operador e consulta é revogado. Atas em [`DECISOES.md`](DECISOES.md) (2026-07-30 · F22).

> ⚠ **Emenda de 22/09/2026 (F62).** O cargo mora em `membros` (§15). A rede do dev passou a existir nos DOIS lugares:
> `membros_guarda_dev()` (na membership, a fonte viva) e `profiles_guarda_dev()` (na coluna congelada, que agora
> reconhece como dev também quem é dev pela membership). `exigir_gestao_de` lê o cargo do alvo em `membros`; as RPCs
> gravam lá; `apagar_usuario` desativa todas as memberships da conta. `plataforma_admins` + `e_plataforma()` nascem
> sem consumidor — a `/dev` continua decidindo por `e_dev()`.

### 13.1 Contexto — o que a F21 deixou aberto

A F21 fechou a autorização em três cargos, mas deixou o **topo achatado**: um admin rebaixa, desativa e — com a gestão nova — apagaria **qualquer pessoa**, inclusive quem mantém o sistema. E a gestão de conta de verdade (trocar o e-mail, apagar a conta, derrubar sessão) não existia em lugar nenhum do app: só no painel do Supabase, que não tem trilha de auditoria do projeto, não valida os domínios de login e não sabe o que é `profiles`.

Some-se a isso o desenho de gravação que a F21 aceitou: `profiles.papel`/`ativo` e `operador_filiais` eram escritos pelo **service role** (`aplicarCargoEVinculos`), que passa por fora de toda policy. Ou seja: a única coisa entre um admin e a gravação era o `if` de uma Server Action — o que não protege contra request forjado nem contra uma action futura que esqueça a guarda.

### 13.2 Decisão

Um quarto cargo, **`dev`** (rótulo de UI "Desenvolvedor"), no **topo** da hierarquia — **dev ⊃ admin ⊃ operador ⊃ consulta** — com três propriedades:

1. **O dev faz tudo que o admin faz**, e a maior parte disso ele **herda sem policy nova**: `e_admin()` deixou de significar "o cargo é admin" e passou a significar "o cargo é de **nível administrador**" (`in ('admin','dev')`). As ~20 policies de `/admin`, a guarda interna da RPC do import e as guardas do app seguiram valendo, sem serem reescritas.
2. **Ninguém abaixo de dev tem poder algum sobre um dev** — não edita, não rebaixa, não desativa, não apaga, não concede o cargo —, e a recusa vale **no Postgres**, não só na tela.
3. **Gestão de conta e diagnóstico** que antes só existiam no painel do Supabase passam a existir no sistema, com trilha: trocar o e-mail de login, apagar uma conta, encerrar as sessões de alguém, e a área `/dev` (diagnóstico, checagens de integridade, auditoria completa com export, manutenção).

### 13.3 Como funciona por baixo

**Enum e funções (`0071`/`0072`).** `alter type papel_usuario add value 'dev' before 'admin'` — a posição mantém a invariante da `0061` ("a ordem dos labels = a ordem de força"), e valor novo de enum não pode ser usado na mesma transação que o cria, daí a migration ir sozinha (precedente `0044`/`0045`). Depois: `e_admin()` vira nível administrador, nascem `e_dev()` e `pode_escrever()`, e `pode_escrever_filial()` trata dev como admin. Os dois buracos que a herança **não** tapava sozinha estão descritos na emenda do §4: `pode_escrever_filial()` tinha o seu próprio `= 'admin'` (um dev perderia toda a escrita de acervo, e **em silêncio** no UPDATE, porque o `USING` de uma policy de UPDATE é filtro de linha, não erro), e cinco policies gateavam por **lista literal** de cargos, que redefinição de função nenhuma alcança.

**A rede (`0073`).** Um trigger `profiles_guarda_dev` recusa **por padrão** qualquer mexida numa linha `dev` e qualquer concessão do cargo `dev` — e trigger roda para todo mundo, **inclusive o service role**, que é justamente quem policy não alcança. Como o service role não carrega identidade, o trigger não pergunta "quem é você?", e sim "você veio pelo caminho oficial?".

**O caminho oficial (`0074`).** Cinco RPCs `security definer` chamadas com o **client de sessão** (nunca o service role): `definir_papel_usuario`, `definir_status_usuario`, `definir_vinculos_usuario`, `apagar_usuario`, `encerrar_sessoes_usuario`. A autorização mora na guarda interna (`exigir_gestao_de`): alvo dev **ou** cargo pedido dev → exige `e_dev()`; o resto → exige `e_admin()`. As funções puras do app (`validarTrocaDePapel`, `validarStatusDeUsuario`, `validarExclusaoDeUsuario`) continuam existindo para dar a **mensagem em pt-BR** antes do SQLSTATE — elas são conveniência, a RPC é a trava.

**Apagar sem apagar a história (`0073`).** A FK `profiles.id → auth.users` foi derrubada e entrou `profiles.excluido_em`: apagar = arquivar o perfil + apagar a conta no Auth. Motivo e consequências na ata de 30/07 em `DECISOES.md` — resumidamente: dez FKs de histórico apontam para `profiles` com `NO ACTION`, então apagar a linha é impossível sem destruir o acervo, e o cascade para `auth.users` fazia `deleteUser()` **falhar**. `papel_atual()` passou a exigir `excluido_em is null`, então perfil arquivado não lê nem escreve.

**Vocabulário e leituras (`0075`/`0077`).** `eventos_admin` ganhou `email_alterado`, `usuario_apagado` e `sessoes_encerradas` (comment da coluna atualizado, regra "mexeu aqui, mexa lá" da `0065`). A `/dev` lê por duas RPCs `security definer` com guarda `e_dev()`: `ultima_migracao_aplicada()` e `dev_checagens_integridade()` — ambas **só-leitura**, com o SQL **fixo dentro da função**. Uma versão anterior recebia a consulta como parâmetro a partir de uma lista fechada no TypeScript; isso é execução de SQL arbitrário com os privilégios do dono da função ("o app só manda da lista" não protege nada, porque quem tem o cargo fala com a API direto), e foi descartada — a proibição de console de SQL viraria letra morta.

**Superfície de RPC (`0078`).** A leitura de advisors **depois** do apply mostrou onze funções novas no lint `authenticated_security_definer_function_executable`. Para nove delas isso é o desenho (são chamadas dentro de expressão de policy, ou são as RPCs de gestão que a Server Action invoca com o client de sessão, cada uma com guarda interna). Duas não eram nenhum dos casos — `exigir_gestao_de()` e `existe_outro_admin_ativo()`, só chamadas **por dentro** das RPCs — e perderam o `execute` de `authenticated`. Nenhuma delas vazava algo grave; "não vaza nada grave" é um argumento pior do que "não está exposta".

**Promoção (`0076`).** As contas do §0 da ordem foram promovidas por **e-mail** (não por uuid: o uuid difere entre ensaio e produção, o e-mail não — é o que faz a mesma migration rodar nos dois bancos e no CI). Zero linha afetada num banco novo é resultado válido.

### 13.4 Consequências

- **Positivas:** o topo deixou de ser achatado — existe um nível de manutenção que um administrador comum não alcança nem apagando, e a recusa vale para request forjado; a gestão de conta saiu do painel do Supabase e entrou no sistema, **com trilha**; o service role saiu do caminho de gravação de acesso (cargo, status **e** vínculos agora são RPC, com `auth.uid()` real); e o diagnóstico do sistema (commit no ar, migrations aplicadas × repositório, contagens, sete checagens de integridade) virou tela em vez de investigação manual.
- **Negativas / a aceitar:** (a) apagar uma conta **pelo painel do Supabase** passa a deixar perfil órfão, porque a FK saiu — o sistema não impede, ele denuncia, e isso virou checagem de integridade; (b) mais uma camada para manter em concordância (guarda pura do app ↔ guarda da RPC ↔ trigger) — divergência é bug, e `supabase/tests/cargo_dev.sql` é a rede; (c) `e_admin()` mudou de significado sem mudar de nome, o que é conveniente e perigoso ao mesmo tempo: quem ler o nome sem ler o comment vai supor "admin exato" — daí o comment do banco e este parágrafo; (d) "encerrar sessões" **não** mata o access token corrente (~1h de janela), limite declarado na própria tela.
- **Neutro:** o **visualizador por senha** não foi tocado (continua sendo outra porta, não um cargo); a máquina de estados, a imutabilidade das movimentações e os domínios de login seguem idênticos; operador e consulta não perceberam nada.

### 13.5 O que **não** foi criado, de propósito

- **Trava de "último dev".** Sistema sem dev é estado legal — era o estado do projeto até 30/07/2026 — e recolocar é uma migration. Trava aqui prenderia a pessoa ao próprio cargo sem ganho.
- **Console de SQL na `/dev`.** O lugar disso é o Supabase Studio. Ver §13.3.
- **Correção automática nas checagens de integridade.** Elas diagnosticam e mostram amostra; corrigir é ato humano, pelo fluxo normal do sistema. Diagnóstico que conserta sozinho é como se perde a confiança no diagnóstico.
- **ADR-003.** O volume não justificou: o modelo do §3 continua de pé, com um cargo a mais no topo — o formato correto para isso é emenda datada, como esta.

---

## 14. Emenda — Ferramentas DESTRUTIVAS do cargo dev (F23 — 30/07/2026)

Emenda ao §13. O modelo de acesso não muda: continuam os quatro cargos em hierarquia estrita, e nada aqui afrouxa nada para admin, operador ou consulta. O que muda é **o que o dev alcança** e, principalmente, **onde a imutabilidade do acervo passa a morar**.

### 14.1 O achado que reorientou a fase

A ordem pedia "prove que UPDATE/DELETE direto segue recusado fora das RPCs, inclusive para o service role". Medindo antes de escrever: **essa garantia não existia**. A imutabilidade de `movimentacoes` e `lancamentos_item` era a AUSÊNCIA de policy de UPDATE/DELETE — e `ativos` não tinha policy de DELETE. Isso segura `authenticated` (a RLS nega o que nenhuma policy permite) e **não segura o service role**, que tem `rolbypassrls` e recebe do Supabase os grants amplos de tabela por default. O app tem um client de service role; o caminho existia de verdade.

Ou seja: o critério de aceitação pedia para *preservar* algo que era preciso *construir*.

### 14.2 A guarda (`0081`) — trigger, como na `0073`

Policy não serve (o service role a ignora). Trigger serve: roda para todo mundo, sempre. `guarda_acervo()` recusa por padrão e as RPCs oficiais abrem a janela `estoque.dev_destrutivo` por GUC **local à transação**, fechando-a ao sair — inclusive no ramo de erro. É o desenho da `0073` aplicado ao ACERVO em vez de a `profiles`.

- `movimentacoes` e `lancamentos_item`: INSERT/UPDATE/DELETE (no INSERT recusa apenas `forcado = true`, para a marca não ser mentida por request forjado).
- `ativos`: **só DELETE** — UPDATE ali é o estado derivado que o sistema grava o tempo todo.
- `pendencias_item` e `anotacoes`: **fora**, e é decisão, não esquecimento — `aplicar_movimentacao` apaga `pendencias_item` no ramo do estorno, e `security definer` **não** isenta de trigger: uma guarda ali quebraria o estorno comum.

Consequência assumida e registrada: a RPC de import teve de ser recriada (`0080`) para abrir a janela — ela apaga acervo e o trigger a alcançaria. O §Escopo da ordem dizia "não toque no import"; a leitura adotada foi "não mude o que o import FAZ", e o diff é provadamente de duas linhas (o `md5` normalizado do corpo, removidas só as linhas `F23`, volta ao valor de antes). Pelo mesmo motivo, `scripts/reset.ts` passou a chamar uma RPC nomeada, `resetar_dados_ficticios`, com `execute` só para `service_role`: antes o service role apagava qualquer coisa de qualquer jeito, agora alcança o acervo por uma função única e auditável.

### 14.3 As sete ferramentas

`apagar_ativo`, `apagar_movimentacao`, `apagar_item` (`0082`); `resetar_acervo`, `resetar_itens` (`0083`); `forcar_estado_ativo`, `forcar_saldo_item` (`0084`). Todas `security definer`, `authenticated`-only, com `exigir_dev_para_destruir()` no topo (cargo dev **e** justificativa de 10+ caracteres) e confirmação digitada validada **na action E na RPC**.

Três escolhas de desenho merecem registro:

- **Apagar movimentação é SÓ-A-ÚLTIMA**, pela ordenação `(created_at, id)` — a mesma do guard de estorno. `snapshot_anterior` encadeia: apagar do meio faria toda snapshot posterior descrever um passado que deixou de existir, e é dela que o estorno restaura. "Replay" seria reescrever histórico para poder apagar um registro. A invariante que sobra é forte e testável: apagar a última deixa o ativo exatamente onde um estorno o deixaria, sem o par na linha do tempo. (Medição incômoda registrada em DECISOES: existem **três** definições vivas e não equivalentes de "a última movimentação" no sistema.)
- **Forçar não revoga a doutrina.** `ajuste` já ignora as transições válidas desde a `0004` e já exige justificativa; forçar grava uma movimentação `ajuste` marcada `forcado`, e o status segue DERIVADO pelo trigger. O que a fase acrescentou de fato foi trilha, guarda de cargo, marca e o **zeramento de detentor nos estados terminais**, que o `ajuste` sozinho não faz.
- **A trilha é gravada dentro da RPC**, na mesma transação — mudando o padrão da F21/F22, em que a action a escrevia. `registrarEventoAdmin` não propaga erro de propósito: aceitável para "convite gerado", inaceitável para uma exclusão irreversível. Ou a trilha entra, ou nada é apagado.

### 14.4 Consequências

- **Positivas:** o acervo passou a ter imutabilidade de verdade (com trigger), e não por omissão de policy; o dev ganhou as correções que antes exigiam SQL no painel do Supabase — agora com confirmação, justificativa, backup e trilha; o backup do reset é **conferido** (a RPC olha se o objeto existe no bucket), endurecendo o ritual de string que o import usa.
- **Negativas / a aceitar:** (a) mais uma camada em concordância — guarda pura ↔ RPC ↔ trigger —, com `supabase/tests/dev_destrutivo.sql` como rede; (b) toda escrita futura em `movimentacoes`/`lancamentos_item` que precise de UPDATE/DELETE terá de declarar a janela, o que é atrito **desejado**; (c) a 8ª checagem de integridade não nasce em zero (3 órfãos antigos no bucket `termos`), o que exigiu escrever o valor de partida na própria tela.
- **Neutro:** visualizador por senha, domínios de login, máquina de estados e o alcance de admin/operador/consulta seguem idênticos.

### 14.5 O que **não** foi criado, de propósito

- **Console de SQL, ou função que receba SQL/tabela/coluna como parâmetro.** Continua proibido — as ferramentas são operações NOMEADAS com SQL fixo.
- **Atalho destrutivo fora da `/dev`.** Nenhum botão "apagar de vez" na ficha, nas listas ou na paleta. Um botão desses ao lado do "estornar" seria clicado por engano algum dia.
- **Tipo novo de enum para a correção-dev.** Custaria um ramo em `status_apos_movimentacao`, a recriação da `0054` e ~8 listas exaustivas em TS — e não compraria exclusão nenhuma, porque as allow-lists de relatório já excluem `ajuste`.
- **Reset que recria dados.** Reset não é seed nem import: deixa o alcance vazio.

## 15. Emenda — O cargo por empresa (F62 — 22/09/2026)

**Status:** aceito · 22/09/2026 (ordem [`prompts/F62-raiz-do-tenant-e-cargo-por-empresa-ultracode.md`](prompts/F62-raiz-do-tenant-e-cargo-por-empresa-ultracode.md), migrations `0152`–`0158`, com as quatro decisões do Johnny da mesma data). Esta seção **muda onde o cargo mora**; nenhum cargo, nenhuma permissão e nenhuma policy mudaram. Ata em [`DECISOES.md`](DECISOES.md) (2026-09-22 · F62).

### 15.1 Contexto

Até a F61 o cargo era **um por pessoa**: `profiles.papel` e `profiles.ativo`. A virada multiempresa ([`PLANO-MULTIEMPRESA.md`](PLANO-MULTIEMPRESA.md), decisão 6: uma conta, vários vínculos) precisa representar um consultor que é administrador na empresa A e só consulta na empresa B — e isso não cabe numa coluna de `profiles`. Mover o cargo depois, com clientes dentro, tocaria o mecanismo de autorização com dado de mais de uma empresa em jogo. Com uma empresa só, é a janela barata.

### 15.2 Decisão

1. **O cargo e o `ativo` moram em `membros (empresa_id, profile_id, papel, ativo)`**, uma linha por (empresa, pessoa). `profiles` guarda o que é da **conta**: nome, e-mail, arquivamento.
2. **`papel_atual()` continua sem parâmetro — é a PONTE.** Responde pela membership na empresa legada (`empresa_legada()`, a WAP): membership ativa e perfil não arquivado; com duas memberships, vale a da empresa legada, nunca a mais forte. Até a F64/F67, as 61 policies e todos os chamadores seguem intactos por causa dela.
3. **O vínculo de escrita é da membership**: `operador_filiais` ganhou `empresa_id` e `membro_id`, com FKs compostas que recusam vínculo com membership ou filial de outra empresa.
4. **As quatro decisões do Johnny:** (i) `filiais.empresa_id` nasce aqui, `not null`, com default constante na WAP até a F64; (ii) as contas dev ganham membership como todo mundo — a trava do último administrador continua contando quem contava; (iii) `profiles.papel`/`ativo` ficam **congelados**, não derrubados, e o rollback **copia de volta primeiro**; (iv) o seed só troca a linha do cargo — as duas empresas fictícias são da F65.

**A escolha de fundo do §4 continua, e ficou mais necessária:** o cargo mora em TABELA consultada a cada request, não em claim do JWT. Com várias empresas, uma claim guardaria o cargo — e a empresa — errados até a renovação do token.

### 15.3 Como funciona por baixo

**A raiz (`0152`).** `public.empresas` com a WAP (uuid fixo, igual nos dois bancos), `slug` com formato e lista fechada de reservados (os segmentos de topo de `src/app/**`, travados por teste de mesa), `razao_social`/`cnpj` separados do `nome`, `patrimonio_digitos`, `cor_acento`, `config jsonb` só objeto. `empresa_legada()` é a fonte única do id da WAP — o app espelha o literal em `src/lib/auth/empresa-legada.ts`, com teste que compara os dois.

**A membership (`0153`).** Tabela, cópia de `profiles` (uma linha por perfil, com papel e ativo), policy de SELECT com o piso de sempre, escrita só pelas RPCs. `membros_guarda_dev()` é a rede do dev na membership, espelho de `profiles_guarda_dev()` (§13.3): fora da janela `estoque.gestao_usuarios`, ninguém concede o cargo dev nem mexe na membership de um dev — nem o service role. `handle_new_user` passou a criar a membership `operador` junto com o perfil.

**A plataforma (`0154`).** `plataforma_admins` (um retrato das contas dev) e `e_plataforma()`, sem parâmetro e **sem consumidor**: a `/dev` segue decidindo por `e_dev()`. A F67 decide a regra.

**Filial e vínculo (`0155`/`0156`).** `filiais.empresa_id` com default `empresa_legada()` (sem reescrever a tabela: default não-volátil). Em `operador_filiais`, um gatilho deriva empresa e membership do par (pessoa, filial) que as telas e as RPCs já gravam — nenhuma chamada precisou mudar.

**As funções de conjunto (`0157`).** As quatro da forma-alvo (MATRIZ R-ACC-68), `security definer`, `search_path = ''`, sem consumidor até a F66.

**A troca (`0158`).** Uma recópia sob lock (fecha a janela entre a `0153` e a troca; a RPC antiga que estiver em voo no apply retoma depois do commit e é RECUSADA pela guarda de `profiles` — `55000` —, em vez de gravar em silêncio na coluna congelada), e as dez funções que liam ou gravavam o cargo em `profiles` recriadas para `membros`: `papel_atual`, `pode_escrever_filial`, `existe_outro_admin_ativo`, `exigir_gestao_de`, as quatro RPCs de gravação, `profiles_guarda_dev` (que passa a reconhecer dev pela membership também) e `checagens_integridade_nucleo`. `apagar_usuario` desativa **todas** as memberships da conta arquivada. As duas colunas de `profiles` ganharam o comentário LEGADO.

**O app.** `getOperador()` lê cargo e status da membership na empresa legada e o que é da conta de `profiles`; `/admin/usuarios` lista a partir de `membros`. Nada muda na tela.

**Rollback.** `supabase/rollback/F62-1-copia-de-volta.sql` (a membership é a verdade desde o apply: quem foi desligado depois volta desligado) e só então `F62-2-desfaz.sql` (os corpos anteriores, na ordem inversa) — este sempre junto de uma cópia refeita, na mesma transação, com `membros` travada (RUNBOOK, "O rollback da F62"). O roteiro `f62_rollback.sql` prova os dois caminhos no CI: com a cópia, a impressão de todo perfil volta idêntica; sem ela, o desligado recupera o cargo.

### 15.4 Consequências

- **Positivas:** o modelo representa "uma conta, vários vínculos" sem mudar o acesso de ninguém — provado pela impressão do acesso por perfil antes × depois nos dois bancos e pela comparação célula a célula no CI; a rede do dev passou a valer também onde o cargo mora agora; o vínculo cruzado entre empresas é recusado pelo banco antes de existir segunda empresa.
- **Negativas / custo:** duas fontes de "dev" durante a transição (a coluna congelada e a membership), e por isso `profiles_guarda_dev` olha as duas até o PATCH que derrubar as colunas; `plataforma_admins` pode divergir do cargo dev (inerte enquanto não houver consumidor); a janela entre o apply de produção e o deploy, em que o app antigo lê a coluna congelada — só a TELA; quem decide acesso é o banco.

### 15.5 O que **não** foi criado, de propósito

- **Nenhuma policy de recorte por empresa.** As 61 seguem iguais; o recorte é da F66.
- **`p_empresa` em `papel_atual()`.** A ponte fica sem parâmetro até as RPCs receberem a empresa (F67).
- **Derrubar `profiles.papel`/`ativo`.** É a rede de reversão; cai num PATCH depois de semanas verdes.
- **Seletor de empresa, segunda empresa no seed, consumidor de `e_plataforma()`.** F70, F65 e F67.

## 16. Emenda — O recorte nas policies, em conjunção com o piso (F66 — 24/09/2026)

**Status:** aceito · 24/09/2026 (ordem [`prompts/F66-policies-ganham-o-recorte-ultracode.md`](prompts/F66-policies-ganham-o-recorte-ultracode.md), migrations `0175`–`0179`, com as três decisões do Johnny da mesma data). Esta seção **muda o texto de 51 policies**; nenhum cargo e nenhuma permissão mudaram para a WAP — provado conta a conta nos dois bancos. Ata em [`DECISOES.md`](DECISOES.md) (2026-09-24 · F66); regras em [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) (R-ACC-108 a R-ACC-116).

### 16.1 Contexto

A F62 pôs o cargo na membership e criou as quatro funções de conjunto; a F63–F65 deram `empresa_id` às 20 tabelas de negócio e tornaram a chave estrutural. Faltava o banco **usar** a chave para decidir o que cada um vê e onde escreve. Com uma empresa só, escrever o recorte é inerte — é a janela barata, a mesma lógica da §15.

### 16.2 Decisão

1. **O termo de empresa entra EM CONJUNÇÃO com o piso, nunca no lugar dele.** Toda policy de `public` cuja tabela tem `empresa_id` ganha `empresa_id = any (array (select public.<fn>()))` em AND com o que já tinha; tirar o piso é a F72, com a prova de que o recorte sozinho basta (a direção B da bateria já emula isso).
2. **A função é a da CLASSE da policy** — a classe sai do piso: leitura pelo piso → `empresas_do_membro()`; escrita (`pode_escrever`, `pode_escrever_termo`, a unidade) → `empresas_de_escrita()`; cargo (`e_admin`) → `empresas_de_admin()`. Quem administra a A e só consulta a B lê as duas pelo piso e administra só a A.
3. **A escrita por unidade é o PAR** `(empresa_id, filial_id)` sobre `unidades_de_escrita()` — decisão 2 do Johnny: entra, provada conta a conta (`pode_escrever_filial(f)` × o par, em toda membership e toda filial, nos dois bancos, 0 divergência antes e depois de cada lote).
4. **`eventos_admin` não muda de forma** (decisão 3 do Johnny): só a leitura da auditoria ganha o recorte, pela classe de cargo.
5. **O CHECK de comprimento vira a F66B** (decisão 1 do Johnny): a ficha com o censo está no PLANO.

### 16.3 Como funciona por baixo

**A forma (`0175`–`0178`).** Um `alter policy` literal por policy, com o nome de hoje e o piso copiado por extenso da migration que o escreveu por último — o `alter policy` troca a expressão inteira. Quatro migrations por família (os cadastros e o movimento do acervo, o vocabulário, os registros e vínculos), porque cada `alter policy` toma ACCESS EXCLUSIVE na tabela até o fim da transação, e o `apply_migration` é uma transação só: `lock_timeout` de 2 s, e todo estado entre dois lotes é repouso válido.

**A trava (o bloco 6 de `catalogo_policies.sql`).** Lê do catálogo QUAIS tabelas têm `empresa_id`, e da ÁRVORE de cada policy (`pg_policy.polqual`/`polwithcheck`) se o termo da classe está na conjunção de cima — o texto de `pg_policies` não distingue `and` de `or` dentro de parênteses; a árvore distingue. Uma guarda confere o próprio analisador com oito árvores sintéticas.

**As `rel_*` (`0179`).** O relatório por motivo e o resumo juntavam `motivos` só pelo código; com a PK de `motivos` por empresa (F65), o membro de duas empresas veria a linha duplicada. O join ganhou o par da FK composta.

**Rollback.** `supabase/rollback/F66-desfaz.sql` — as 51 policies de volta ao texto de antes da `0175` e as duas `rel_*` ao corpo da `0143`; roda antes dos rollbacks da F65 para trás (RUNBOOK, Anexo F66).

### 16.4 Consequências

- **Positivas:** o dado de uma empresa deixa de ser legível por quem não é membro dela — provado pela primeira vez entre duas empresas, pelo catálogo (a bateria das seções 10 e 11 de `isolamento_tenant.sql`); a escrita por unidade não confunde a filial 3 da A com a 3 da B; a doutrina do predicado perdeu seis exceções (18 → 12).
- **Negativas / custo:** o piso continua avaliado em toda leitura até a F72 (duas `InitPlan` por statement, medidas pelo `medir-rls.mjs`); a ponte `papel_atual()` e as funções de cargo seguem globais (empresa legada) até a F67 — com uma segunda empresa real antes disso, o cargo da pessoa na B ainda viria da WAP.

### 16.5 O que **não** foi criado, de propósito

- **Tirar o piso.** F72.
- **Cargo e escrita por empresa nas funções** (`e_admin`, `pode_escrever`, a ponte), Storage e Realtime. F67.
- **Recorte em `profiles`.** F69.
- **Índices liderados por `empresa_id`.** F70 — sob o `= any` de um `InitPlan` o planner não os usa para ordenar (PLAN-F66 §3); com a empresa escolhida como igualdade, sim.

## 17. Emenda — O cargo POR EMPRESA nas funções, nas `security definer` e nas destrutivas (F67 — 13/11/2026)

**Status:** aceito · 13/11/2026 (ordem [`prompts/F67-cargo-por-empresa-definer-e-destrutivas-ultracode.md`](prompts/F67-cargo-por-empresa-definer-e-destrutivas-ultracode.md), plano [`PLAN-F67.md`](PLAN-F67.md), migrations `0185`–`0193`, com as decisões do Johnny de 12/11 e 13/11). Para a WAP, ninguém muda de cargo nem de alcance — provado conta a conta nos dois bancos contra um oráculo da regra de antes. Ata em [`DECISOES.md`](DECISOES.md) (2026-11-13 · F67); regras em [`MATRIZ-REGRAS.md`](MATRIZ-REGRAS.md) (R-ACC-124 a R-ACC-130).

### 17.1 Contexto

A §15 pôs o cargo na membership e deixou a PONTE: `papel_atual()` respondia pela membership na empresa LEGADA, e todo corpo que decidia por cargo (`e_admin()`, `e_dev()`, `pode_escrever()`, `pode_escrever_filial`, as guardas das RPCs de conta e da Zona destrutiva) herdava a ponte. A §16 deu o recorte às policies — mas as `security definer` atravessam a RLS por construção, e nelas o cargo "da WAP" valeria para qualquer empresa. Com uma segunda empresa real, o admin da A administraria a B pela porta das RPCs.

### 17.2 Decisão

1. **O cargo por empresa tem NOME PRÓPRIO**: `papel_na_empresa(p_empresa)` é a fonte única; `e_admin_na`, `e_dev_na`, `pode_escrever_na` derivam dela; `pode_escrever_unidade(p_empresa, p_filial)` testa a empresa da filial ANTES do cargo. Empresa nula → NULL/false. A plataforma é `dev` em toda empresa que existe ("dev sou só eu" — decisão 13/11-1: o cargo dev é só do Johnny, e a Zona destrutiva de qualquer empresa é dele por desenho). A ficha pedia `papel_atual(p_empresa)`: com 60 policies citando a forma sem argumento, ou `cascade`, ou uma sobrecarga ambígua — o nome próprio evita os dois.
2. **O piso é o cargo MAIS FORTE entre as memberships ativas** (`0188`) e só vale PAREADO numa policy com o recorte do mesmo cargo — pareado, é exatamente "este cargo nesta empresa". **Isto REVERTE a frase da `0158`** ("a ponte responde pela empresa legada, nunca pelo cargo mais forte entre empresas"): ela existia porque havia consumidor do piso SEM par, que leria o cargo da empresa errada; a F67 converteu todos (a trava Qa/Qb de `cargo_por_empresa.sql` recusa um novo), e o "mais forte" passou a ser o que o recorte já delimita. `e_dev()` saiu na contração.
3. **Toda `security definer` alcançável que recebe id do cliente confere a empresa por uma primitiva POR EMPRESA** (a asserção 4 de `definer_sem_tenant.sql`), e toda RPC destrutiva, de conta, a mesa e o import recebem `p_empresa uuid` como 1º argumento, sem default: a linha, a filial e o alvo têm de ser da empresa (42501). **Nenhum alcance multi-empresa**: o "tudo" do reset é toda filial DESTA empresa, e a confirmação carrega a quantidade.
4. **O conflito entre empresas é impossível por construção** — as views da mesa agrupam por (empresa da filial, chave).
5. **O termo é recusado pelo banco** para empresa sem modelo próprio (gatilho, 42501), em qualquer caminho.
6. **Trocar a assinatura sem trocar o nome** (decisão 13/11-2): a forma nova nasce ao lado da antiga, o app novo vai ao ar, e a antiga sai depois da prova de zero chamadas (RUNBOOK, Anexo F67).

### 17.3 Como funciona por baixo

**A expansão** (`0185`–`0192`): as formas por empresa; os consumidores sem par convertidos (a empresa real, ou a legada EXPLÍCITA com o destino escrito — Storage → F67B, `profiles` → F69, observabilidade, o backup da F6A); as nove policies sem par; o piso; as cinco de conta; as destrutivas, a prévia e o import; a mesa; a trava do termo. As antigas ficam, só com a chave de advisory por empresa (as famílias não se cruzam na janela). **A contração** (`0193`): `drop function` das 20 antigas e de `e_dev()`.

**O TS**: a empresa da FILIAL quando a operação tem filial (`src/lib/escopo/empresa-da-filial.ts`); senão `empresaDaOperacao()` — a legada EXPLÍCITA, o ponto de injeção da F70 —, contada arquivo a arquivo pela catraca `src/lib/auth/empresa-legada-catraca.test.ts`. As guardas de Server Action continuam dando a mensagem; quem decide é o banco.

**A prova**: o conta a conta (`scripts/perf/conta-a-conta.mjs`, fases `f67-antes`/`f67-depois`) compara, para cada membership ativa, as funções reais com um ORÁCULO da regra de antes escrito no bloco — antes do apply (o oráculo é a regra viva) e depois de cada lote (o novo = o oráculo). A bateria entre duas empresas fictícias é `isolamento_tenant.sql` (10k as RPCs de conta, 10l as destrutivas, 10m a trava do último administrador), `conflito_entre_empresas.sql` e `termo_bloqueado.sql`.

**Rollback**: `supabase/rollback/F67-desfaz.sql`, idempotente nos dois estados (só a expansão; expansão + contração), antes dos rollbacks da F66 para trás. Depois dele a ponte volta.

### 17.4 Consequências

- **Positivas:** o cargo da pessoa na B vem da B; o admin da A não escreve, não destrói, não importa, não resolve conflito e não gere conta na B — provado pela primeira vez pelas RPCs, não só pelas policies; o "tudo" deixou de ser uma frase de 12 caracteres capaz de apagar todos os clientes; o termo em nome de outra empresa deixou de ser possível.
- **Negativas / custo:** o TS ainda pergunta pela legada EXPLÍCITA onde a operação não tem filial (a F70 troca pela empresa da sessão); a plataforma conta na trava do último administrador onde é membro (a forma é da F69); o piso continua avaliado em toda leitura (F72); a filial inexistente agora fecha até para o admin (antes abria pelo cargo) — nenhuma filial real muda de resposta.

### 17.5 O que **não** foi criado, de propósito

- **Storage e Realtime por empresa.** F67B.
- **O fim do default `empresa_legada()`** e os escritores comuns. F67C.
- **A identidade por empresa** (`handle_new_user`, `profiles`, as contas dev fora de `membros`). F69.
- **A empresa da sessão na tela.** F70.
- **Trava nova sobre conceder o cargo dev.** A forma é da F69 (a decisão 13/11-1 está só registrada).

## 18. Emenda — Storage e Realtime por empresa (F67B — 16/11/2026)

Status: **Aceita** (execução: `docs/prompts/F67B-storage-e-realtime-por-empresa-ultracode.md`; plano `docs/PLAN-F67B.md`;
regras R-ACC-131 a R-ACC-136 da `MATRIZ-REGRAS.md`).

### 18.1 Contexto

Até a F67 os dois buckets respondiam pela empresa legada: o `.docx` do termo por `pode_escrever_na(empresa_legada())` e um
`coalesce(…, true)` que deixava gravar o nome que nenhuma linha referenciava; o backup do import, do reset e da mesa por
`e_admin_na(empresa_legada())` sobre o bucket inteiro — o admin de uma segunda empresa leria o dump do acervo da primeira
(nome de colaborador, patrimônio, termo assinado), e o admin da WAP leria o da segunda. As três assinaturas de tempo real
não levavam filtro nenhum. A F67 tirou a ponte do cargo; o Storage e o Realtime ficaram para esta emenda (decisão 12/11-2).

### 18.2 Decisão

1. **O `.docx` é da LINHA** que o referencia: lê quem é membro ativo da empresa dela, escreve quem pode escrever a linha,
   e um nome sem linha não é gravável nem legível pela sessão. Daí a inversão do `persistirTermo` — a linha antes do
   arquivo, com o rollback de cada ramo.
2. **O backup é da EMPRESA DO CAMINHO**: `<família>/empresa-<uuid>/…`, uma forma ancorada por família, lida por
   `empresa_do_caminho_backup`; quem pede tem de administrar aquela empresa. O caminho nasce numa função única do TS
   (`src/lib/storage/caminho.ts`), espelhada em SQL.
3. **Os backups antigos** (sem empresa) ficam legíveis só pelo admin da WAP, por uma cláusula FECHADA pela lista das
   formas antigas, e nunca graváveis (decisão 16/11-1 do Johnny).
4. **O service role toca arquivo só depois da RPC e só na lista que ela devolveu** — inclusive no import (16/11-2).
5. **Os `.docx` sem registro** saem só pela ferramenta nomeada da Zona destrutiva (só a plataforma, com idade mínima de
   1 hora, trilha antes da cópia).
6. **O Realtime** leva `filter: 'empresa_id=eq.<id>'` com a empresa vinda do servidor; a segurança continua sendo a RLS de
   SELECT de cada tabela, conferida por assinante, e a publication tem trava de catálogo (RLS, empresa, recorte, replica
   identity não-`full`).
7. **Expandir e contrair, zero janela** — a janela por CONTAGEM DE OBJETOS: nenhum objeto novo numa forma antiga depois do
   deploy.

### 18.3 Como funciona por baixo

**A expansão** (`0194`–`0197`): as funções do caminho (`empresa_do_caminho_backup`, `caminho_backup_legado`, os
`prefixo_backup_*(uuid, …)`); as policies de `backups-import` aceitando as duas formas; as quatro RPCs que conferem o
caminho aceitando as duas; a 12ª checagem reconhecendo as duas e a raiz `orfao/`; `pode_escrever_termo(empresa_id,
ativo_ids)` e as policies de `termos_gerados` por ela. **A contração** (`0198`–`0199`): a leitura do termo pelo join e o
`coalesce(…, false)`; as policies de `backups-import` na forma final; as RPCs só a forma nova; as assinaturas antigas fora.

**O TS**: `persistirTermo` em `src/lib/termos/persistir.ts`; os três escritores de backup pela função única; o import com
o client administrativo só no passo dos `.docx`; `traduzirErroStorage` para as recusas do Storage (que chegam pela API,
não por SQLSTATE); o Realtime com a empresa por prop (`empresaDaOperacao()` nas três páginas, contadas pela catraca até a
F70).

**A prova**: `supabase/tests/storage_por_empresa.sql` (duas empresas fictícias, as policies REAIS, os dois sentidos),
`catalogo_policies.sql` §9, `persistir.test.ts`, `caminho.test.ts`, catorze mutações do injetor, e o conta a conta
(`scripts/perf/conta-a-conta.mjs`, fases `f67b-*`) com as duas divergências declaradas.

**Rollback**: `supabase/rollback/F67B-desfaz.sql`, GERADO, idempotente nos dois estados; roda ANTES do da F67. Nenhum
objeto de Storage se move: um backup gravado na forma nova fica no bucket, alcançável só pelo service role e pelo admin
da WAP (a policy de antes).

### 18.4 Consequências

- **Positivas:** o admin da B não lê nem grava o backup ou o `.docx` da A, nos dois sentidos — provado com as policies
  reais; o arquivo sem dono deixa de nascer (a linha vem antes); a faxina do que sobrou tem ferramenta, trilha e cópia.
- **Negativas / custo:** um `.docx` cuja linha a RPC apagou só é alcançável pelo service role (o client administrativo
  entra no import, declarado); os backups antigos ficam legíveis à WAP indefinidamente; o filtro do tempo real ainda usa
  a empresa da operação (F70).

### 18.5 O que **não** foi criado, de propósito

- **A empresa na escrita comum** (o fim do default `empresa_legada()`). F67C.
- **A empresa da sessão** — no filtro do tempo real, na mesa, na fechadura de `urlBackup`. F70.
- **Retenção dos backups antigos** e das variantes superadas de termo. Decisão de produto, fora.
- **Executar a ferramenta de órfão em produção.** Entregue, não executada.

## 19. Emenda — O fim do default: a escrita informa a empresa (F67C — 16/11/2026)

Status: **Aceita** (execução: `docs/prompts/F67C-fim-do-default-ultracode.md`; plano `docs/PLAN-F67C.md`; regras
R-ACC-137 a R-ACC-143 da `MATRIZ-REGRAS.md`).

### 19.1 Contexto

Desde a F62–F64 as 20 tabelas de negócio tinham `empresa_id uuid not null default public.empresa_legada()`: toda linha que
alguém criasse sem dizer a empresa nascia DA WAP por omissão. Com uma empresa só isso era invisível; com duas, o defeito
mais silencioso possível — a movimentação numa filial da B, por um caminho que esqueceu a empresa, era recusada pela FK
composta (`23503`) com a causa escondida; um item, um motivo, um tipo, um colaborador sem filial ou uma linha da trilha de
Auditoria criados pela B nasciam da WAP SEM ERRO NENHUM, porque não têm pai que os confira. E o compilador não ajudava: o
gerador de tipos lê "not null com default" como opcional no `Insert`.

### 19.2 Decisão

1. **Toda escrita diz a empresa; o default sai por último.** Expandir (os escritores passam a mandar) e contrair (o
   default sai), por lote — acervo, vocabulário e registros, `filiais` — e o drop só depois do deploy do app que manda a
   empresa e de uma janela por FORMA de INSERT em `pg_stat_statements` (decisões 16/11-3 e 13/11-2 do Johnny).
2. **A empresa vem do PAI, não de um parâmetro.** Nas 17 funções SQL que inseriam sem a coluna, a empresa de cada linha é a
   da FILIAL que a própria linha grava, pela ponte única `empresa_da_filial(smallint)` (a anotação, a da filial do ativo;
   o substituto da devolução, a do antigo). Mesma assinatura: a troca de corpo é atômica e o app no ar nem percebe. Um
   `p_empresa` novo seria um valor que só pode DIVERGIR do pai — um modo de falha a mais —, e mudaria 17 assinaturas. A
   única assinatura nova é a da ferramenta de órfão (uma trilha de plataforma sem pai: a empresa da operação). No app, a
   da filial da operação (`empresaDaFilial`) quando há filial; a da operação (`empresaDaOperacao()`, a legada EXPLÍCITA até
   a F70) quando não há; o colaborador criado dentro de uma movimentação, a da filial DELA (com a filial na B, a FK
   composta da movimentação recusaria o colaborador da WAP); o termo, a dos ativos; a trilha, a empresa ALVO.
3. **Descartado: um gatilho BEFORE INSERT que derivasse a empresa do pai quando ela viesse nula.** Seria o default
   disfarçado — a linha continuaria nascendo "por omissão", só que de outro lugar —; o tipo gerado exigiria a coluna no
   `Insert` de qualquer jeito; e ele somaria um gatilho às 20, na ordem alfabética que `termo_da_empresa`,
   `termo_exige_modelo_da_empresa` e `kit_motivo_da_empresa` já disputam (todos leem `new.empresa_id`).
4. **O tipo é a trava do app**: `empresa_id` obrigatório no `Insert` das 20 — um INSERT sem a empresa deixa de COMPILAR —, e
   uma trava de mesa reprova a volta do `?` (o gate de deriva compara conjuntos, não opcionalidade).
5. **Escrever a coluna não é lê-la.** A régua "ninguém lê `empresa_id`" (F63/F64) contava a lista de colunas do INSERT como
   leitura; desde a F67C toda escrita a cita por obrigação. A régua mudou de natureza: a lista de colunas do INSERT e o
   alvo do `ON CONFLICT` saem antes do predicado; ler para recortar continua nominal (os leitores por chave natural da
   nota F65 entraram como exceções nominais, com motivo).

### 19.3 Como funciona por baixo

**A expansão** (`0200`–`0204`): as 17 funções recriadas com a coluna na lista e a ponte no valor; a assinatura nova da
ferramenta de órfão ao lado da antiga. **A contração** (`0205`–`0207`): `alter column empresa_id drop default` nas 20, uma
tabela por comando, e a assinatura antiga da ferramenta fora. **As travas**: 15b/15c/15e de `catalogo_policies.sql`
EXIGEM a ausência; a 15l (derivada do catálogo) reprova `empresa_id` com default em qualquer tabela de `public`, inclusive
futura; a 15m reprova INSERT numa das 20 sem a coluna no corpo de qualquer função; `escrita-com-empresa.test.ts` faz o
mesmo no disco e em `src/**`/`scripts/**`; `empresa-obrigatoria-no-insert.test.ts` trava o tipo.

**A prova**: `supabase/tests/escrita_por_empresa.sql` (cada uma das 17 funções e o import, chamados por um membro da B,
gravam a B, e o par na A grava a A; o INSERT sem a coluna é `23502` nas 20; o com a empresa errada, `23503` ou `42501`; o
`update motivos` com duas empresas de mesmo código alcança uma); a cadeia inteira do CI com o default fora; o injetor; e,
em produção, a janela por forma e a vigília dos `23502` depois de cada drop.

**Rollback**: `supabase/rollback/F67C-desfaz.sql`, GERADO, idempotente nos dois estados — o `set default` primeiro, que
sozinho já devolve o comportamento de antes; roda ANTES do da F67B.

### 19.4 Consequências

- **Positivas:** nenhuma linha nasce de uma empresa "por omissão"; o escritor esquecido é barulhento (`23502`, com a frase
  pt-BR) em vez de calado; o import de uma empresa que não é a WAP passa a gravar a empresa dela; o `update motivos` não
  alcança a outra empresa; o restaurador preenche a empresa da filial num backup de antes da F63.
- **Negativas / custo:** uma ida a mais ao banco (a ponte) por escrita com filial no app; a trilha de Auditoria continua
  sem propagar a falha (F21) — por isso a causa nomeada no log e a vigília; o colaborador de um lote multi-filial e os
  escritores sem pai ainda gravam a empresa da OPERAÇÃO (a legada explícita) até a F70.

### 19.5 O que **não** foi criado, de propósito

- **A empresa da sessão** (o seletor) — cada `empresaDaOperacao()` desta emenda é ponto de injeção da F70, contado pela
  catraca. **O vocabulário inicial de uma empresa nova** (sem ele o import dela não acha termo nem prefixo) — F70.
- **A senha de visualização por empresa** — aqui `senhas_acesso` só grava a empresa da operação; F68.
- **O seed com duas empresas** — backlog (decisão 16/11-4).
- **Recortar a view `v_colaboradores_textos`** (consolidar colaboradores) e os primos dos leitores por slug — F70.


## 20. Emenda — A porta pública por empresa (F68 — 19/11/2026)

Status: **Aceita** (execução: `docs/prompts/F68-porta-publica-por-empresa-ultracode.md`; plano `docs/PLAN-F68.md`; regras
R-ACC-144 a R-ACC-152 da `MATRIZ-REGRAS.md`; decisões 19/11-1, 19/11-2 e 19/11-3 do Johnny).

### 20.1 Contexto

O visualizador por senha (`/relatorios/**`, o cookie `wap_view`) era a "outra porta" do §13: quem entra por senha não tem
conta, logo não tem identidade no banco. Até a F67C ela era servida por um client com **service role**, que passa por fora
de toda RLS: o único muro era o código do app, a senha era uma só para a WAP (`scrypt` conferido no app, o app lendo o
hash), e o cookie era um envelope HMAC com o `senha_id` dentro. Com duas empresas isso não serve: a senha e a sessão
precisam ser DA empresa, e o service role no caminho de uma tela pública é o pior lugar para ele.

### 20.2 Decisão

1. **A porta são DUAS funções `security definer`, e `anon` as executa** — `relatorio_publico_abrir` (a entrada) e
   `relatorio_publico_dados` (a leitura, por pedido de uma lista fechada: `porta`, `sessao`, `gerados`, `gerado`,
   `encerrar`). São as únicas funções de `public` executáveis por `anon` (R-ACC-144), nominais no catálogo
   (`k_secdef_anon`, asserções 4a/4b de `catalogo_secdef.sql`), com `search_path = ''` e sem EXECUTE a `public`,
   `authenticated` nem `service_role`. O app fala com elas por `src/lib/supabase/publico.ts` (chave `anon`, sem cookie) e
   nunca cria client administrativo nem de sessão no visualizador.
2. **A sessão é uma linha no banco, e o portador é um token opaco.** `abrir` sorteia 32 bytes, devolve o token uma vez e
   guarda só o `sha-256` (`sessoes_visualizador`); vale 24 h NO BANCO e é conferida por dentro a cada pedido.
3. **O banco confere a senha** (bcrypt do `pgcrypto`, custo 10, K = 5 ativas por empresa, 72 bytes). O app não lê mais o
   hash, e nenhum client fora do banco toca `senhas_acesso` (decisão 19/11-3). A gestão (criar, conferir, revogar) vira três
   funções por empresa, com `e_admin_na(p_empresa)` antes de qualquer efeito.
4. **O contador mora dentro de `abrir`**, com dois tetos antes de qualquer senha: por empresa (20 / 60 s) e por (empresa,
   origem) (5 / 60 s). As cinco recusas devolvem a mesma resposta e fazem o mesmo trabalho (sempre 5 `crypt()`).
5. **A resposta passa por uma lista branca no banco** (`relatorio_publico_projetar`; fonte única TS
   `lista-branca-porta.ts` = `k_lista`): nenhum nome de pessoa e nenhum id interno sai, nem dos snapshots antigos. O texto
   livre (observações, anotações, nº de chamado) sai.
6. **A rota é `/r/<slug>/relatorios/**`**, fora de `(app)`; a antiga `/relatorios/**` sem operador responde 308 para a porta
   da empresa legada. O ao vivo pela senha some até a F68B (voltou na v1.77.0 — §21).

### 20.3 Como funciona por baixo

`0208` confere que o `pgcrypto` existe e acrescenta `unique (empresa_id, id)` a `senhas_acesso`; `0209` e `0210` criam as
duas tabelas deny-all (R-ACC-31: RLS ligada, zero policy, nenhum privilégio a `anon`/`authenticated`/`service_role`);
`0211` as três funções de gestão; `0212` a projeção e as duas portas. A prova: `isolamento_viewer.sql` (o roteiro que só
passou a ser testável agora), o par 4a/4b do catálogo, a trava TS↔SQL da lista branca, o injetor (nove mutações) e, no
ensaio, uma prova viva com `set local role anon` e `statement_timeout` de 3 s. Rollback: RUNBOOK, Anexo F68.

### 20.4 Por que assim — as alternativas descartadas

- **RLS para `anon`: descartada.** Quem entra por senha não tem identidade no banco; uma policy para `anon` numa tabela de
  negócio seria leitura SEM SESSÃO para quem tiver a chave pública (que é pública por desenho). A asserção 5 de
  `seguranca_catalogo.sql` diz o contrário do que isso exigiria: nenhuma policy cita `anon`/`public`. A função pequena,
  que confere a senha e a sessão por dentro e projeta a resposta, é auditável por inteiro; uma policy não é.
- **O `senha_id` no cookie como portador: descartado.** É a senha em outra forma, legível, e vale enquanto a senha estiver
  ativa: um cookie copiado viraria acesso sem prazo, e as 24 h só existiriam no navegador. O token opaco com o hash no banco
  expira no banco e morre na revogação, na chamada seguinte.
- **O app conferir a senha: descartado.** Obrigaria o app a ler o hash (o service role no caminho). Com o banco conferindo,
  nenhum client fora dele toca `senhas_acesso`.
- **A rota antiga atrás de flag: descartada** (decisão 13). Manteria o service role vivo no código, tornaria falso o
  "pronto quando" da ficha e dependeria das senhas `scrypt` que a fase aposenta. A reversão é o revert do PR de código e o
  deploy, e DEPOIS o `F68-desfaz.sql`.
- **`request.headers` como chave do contador: descartado.** Para o app, o `x-forwarded-for` é o IP do servidor da Vercel
  (todos os gestores num balde só); para quem chama direto pelo PostgREST, o primeiro item é forjável.
- **Pré-hash da senha para passar de 72 bytes: descartado.** Recusar é a única escolha que prova por construção que duas
  senhas diferentes nunca abrem a mesma linha.

### 20.5 Consequências

- **Positivas:** o service role sai do visualizador; a senha e a sessão são da empresa; a revogação vale na chamada
  seguinte; o cookie copiado expira; nenhum nome de pessoa sai pela porta.
- **Negativas / custo:** (a) **o contador tem um custo declarado**: a chave `anon` é pública, então quem chama a função
  direto forja a origem — o teto por EMPRESA limita isso, mas quem o esgota tranca a porta daquela empresa por até 1 minuto
  (a janela vence sozinha); força bruta distribuída de verdade é o WAF da F73. (b) **O texto livre sai** pela porta: um
  operador pode ter digitado um nome numa observação — risco declarado (decisão 7), e vai em "o que este relatório NÃO
  prova". (c) O advisor `anon_security_definer_function_executable` passa a mostrar **2 WARN declarados**, e 2 INFO
  `rls_enabled_no_policy` (as tabelas deny-all). (d) As 5 senhas `scrypt` de hoje deixam de abrir: o Johnny cria as novas
  pela tela. (e) O ao vivo pela senha some até a F68B.

### 20.6 O que **não** foi criado, de propósito

- **O relatório ao vivo pela porta e a contração** (`registrar_tentativa_senha`/`senha_tentativas`) — F68B (feitos: §21).
- **A lista de senhas por empresa e a escolha da empresa na gestão** — F69/F70 (`empresaDaOperacao()` segue como ponto de
  injeção).
- **WAF / limite na borda** — F73.
- **Um console ou um pedido genérico em `dados`**: a lista de pedidos é FECHADA; pedido fora dela é a recusa da sessão.

## 21. Emenda — O relatório ao vivo pela porta (F68B — 30/11/2026)

Status: **Aceita** (execução: `docs/prompts/F68B-relatorio-ao-vivo-pela-porta-ultracode.md`; plano `docs/PLAN-F68B.md`; regras
R-ACC-153 a R-ACC-162 da `docs/MATRIZ-REGRAS.md`; decisões 30/11-1 e 30/11-2 do Johnny). Emenda ao §20: o §20 entregou a
porta (entrar, a sessão, os relatórios gerados) e deixou o relatório ao vivo de fora; este o devolve.

### 21.1 Contexto

Depois da F68, quem entrava por senha lia só os relatórios GERADOS (os snapshots congelados, projetados por uma lista branca
no banco). O relatório AO VIVO — o do operador, calculado na hora a partir do acervo — não existia na porta: a montagem dele
(as funções de `queries/relatorios/**`) fazia 26 leituras do banco com o client do operador, e a porta não tem client, nem
identidade, nem RLS. Duas saídas eram possíveis: (a) devolver o snapshot PRONTO pelo banco, calculando tudo em SQL; ou (b)
servir as LEITURAS pela porta e manter a montagem no TypeScript. O Johnny decidiu (30/11-1): uma montagem só.

### 21.2 Decisão

1. **A montagem fica no TypeScript, e a porta serve LEITURAS.** `getSnapshotRelatorioV2` recebe uma FONTE DE LEITURA
   (`FonteRelatorio`, um método por leitura do censo). A fonte do operador é o código de sempre; a da porta chama 25 pedidos
   `ler_*` de `relatorio_publico_dados` (a lista fechada cresce de 5 para 30 pedidos), como `anon`, só por `publico.ts`. A
   montagem mora em `src/lib/relatorios/montagem/`, não cria client nem importa `@/lib/supabase/*`; e a EMPRESA não é dela —
   na porta é a da sessão, derivada pelo banco.
2. **O que a porta passa a devolver a quem tem uma sessão.** Linhas de leitura (ativo, movimentação, lançamento de item,
   filial, saldo), **com os ids internos da empresa da sessão** — decisão 30/11-1: eles saem do banco até o SERVIDOR Next,
   porque é com eles que a montagem junta as linhas (o estado do ativo com o chamado, a saída com o estorno, o saldo com o
   item). Cada id está em `IDS_DAS_LEITURAS` com o motivo, e a lista é TS↔SQL (a seção `leituras` de `LISTA_BRANCA_PORTA` =
   o `k_lista` do corpo vigente de `dados`). **Pessoa não sai:** as auxiliares não SELECIONAM `colaborador`, `setor`, o autor
   da anotação, nem `colaborador_id`/`criado_por` — a pessoa chega à montagem como `null`. O texto livre (observação, texto
   de anotação, chamado) sai, como nos gerados (decisão 7 da F68). Isto MUDA o §20.2 item 5 ("nenhum id interno sai") para as
   leituras; para os `gerados` e para o snapshot projetado, continua valendo.
3. **O NAVEGADOR não recebe id: a projeção antes do render.** A página (Server Component) monta o snapshot com ids e, antes de
   passar QUALQUER prop a um componente, o projeta por `LISTA_DO_SNAPSHOT` — a mesma lista dos gerados —, confere
   `cabeNaLista` (campo fora da lista lança) e completa para os tipos (`completarParaRender`: chave de pessoa vira `null`,
   id vira índice sintético). O payload RSC não leva id nem pessoa; `FilialTabs` (Client) recebe só `slug` e `nome`. Quem
   tem uma sessão e chama a porta direto com a chave `anon` — que é pública por desenho — recebe os ids internos DA EMPRESA
   DELE, e nada de outra empresa nem de pessoa. É um vazamento aceito e declarado: um id de ativo, sozinho, não identifica
   ninguém e não abre nada (a RLS, para quem tem conta, e a diagonal, para quem tem sessão, continuam decidindo).
4. **A diagonal por LINHA.** `dados` deriva a empresa da sessão e a entrega a cada auxiliar, que filtra TODA tabela por
   `empresa_id = <a empresa>` — inclusive as linhas pedidas por id: o id de outra empresa volta como um id inexistente. A
   filial de outra empresa recebe a mesma recusa `filial` da inexistente. A diagonal da F68 (a sessão de A com o slug de B)
   continua, agora também por linha.
5. **As auxiliares são `security INVOKER`, sem EXECUTE para ninguém.** Três funções por família de tabela
   (`relatorio_publico_ler_ativos`, `_ler_movimentacoes`, `_ler_itens`), `search_path = ''`, nomes qualificados, nenhum
   privilégio a `anon`, `authenticated`, `service_role` nem `public`: só o dono as chama, de dentro de `dados` (definer).
   Isto **desvia da proposta original da ordem (definer)**, e o porquê é a segurança do erro: se um EXECUTE for dado a
   `anon` por engano, uma invoker corre COMO `anon` e a RLS devolve zero linha; uma definer abriria a empresa que o chamador
   escolhesse. As exceções de `anon` seguem sendo só as duas portas (R-ACC-144); a asserção 4c prova as três auxiliares
   (existem, invoker, ninguém as executa) e a 4d, que a família `relatorio_publico_*` é fechada.
6. **Os argumentos são validados por dentro antes de qualquer leitura** (período na faixa 1900-01-01 → 2999-12-31, de ≤ ate,
   até 100 ids, `tamanho` 1–1.000, cursor, família), e a página valida de novo pelo `resolverPeriodo` do operador (paridade).
7. **A prova do teto e da equivalência** é medida, não suposta: a régua do pior caso de cada pedido (n ≥ 10, `anon`, pelo
   HTTP, abaixo de 2,5 s contra o teto de 3 s do papel), e a equivalência em três camadas — por construção (a mesma
   montagem), leitura a leitura no CI (`f68b_equivalencia.sql`) e de ponta a ponta pelo md5 do snapshot (o operador e a porta
   nas mesmas 21 combinações).
8. **A contração.** O contador antigo da senha (`registrar_tentativa_senha` e `senha_tentativas`) e o cookie `wap_view`
   saem (`0217` e o app), depois do deploy e da janela remedida. R-ACC-161.

### 21.3 Como funciona por baixo

`0213`, `0214` e `0215` criam as três auxiliares (ADITIVAS); `0216` recria `relatorio_publico_dados` com os 25 pedidos — os 5
pedidos da F68 ficam byte a byte; um pedido de leitura percorre: sessão → diagonal → argumentos → filial → recorte (o
Consolidado = as filiais da empresa, montado por dentro, nunca recebido do chamador) → leitura numa auxiliar → projeção pela
lista do pedido → `{"ok": true, "linhas": [...], "proximo": <cursor|null>}`. A página lê as páginas de 1.000 linhas e os
lotes de 100 ids (até 6 em voo) — os mesmos limites do operador — e a fonte da porta faz o `safeParse` de TODA resposta. A
`0217` derruba as duas peças. Rollback: o revert do PR de código e o deploy primeiro; depois `F68B-desfaz.sql` (recria as
peças, devolve `dados` ao corpo da `0212`, derruba as auxiliares) e só então o `F68-desfaz.sql` (RUNBOOK, Anexo F68B).

### 21.4 Por que assim — as alternativas descartadas

- **O snapshot pronto servido pelo banco: descartado.** Obrigaria a duplicar em SQL as funções de montagem (agrupamento,
  séries, "sem sinal", o mínimo, a degradação do catálogo, a ordem das tabelas) — duas implementações do mesmo relatório, que
  divergiriam sem ninguém ver. Com a leitura servida e a montagem única, o que difere entre operador e porta é só de onde vêm
  as linhas, e o que se prova é a equivalência dessas linhas.
- **Pedido genérico (tabela, colunas e filtro como parâmetro): descartado** (o §20.6 e a regra do CLAUDE.md: SQL, tabela ou
  coluna como parâmetro é console). Cada pedido tem os nomes de tabela e de coluna escritos no próprio ramo.
- **Auxiliares `security definer`: descartado** (item 5 acima).
- **A montagem em `queries/relatorios/`: descartado.** Exigiria ~10 exceções nominais para a árvore pública alcançar
  `queries/**` — afrouxar a fronteira. Fora de `queries/`, a fronteira ganha exceções só para o Zod puro e os utilitários puros.
- **Tirar os ids da resposta da porta: descartado** (decisão 30/11-1). Sem eles a montagem não junta as linhas; recriá-los
  como ids sintéticos no banco quebraria a equivalência com o operador. O que se garante é que NÃO chegam ao navegador.
- **Confiar na RLS dentro da porta: impossível**, e este foi o achado da fase (21.5).

### 21.5 Consequências

- **O vazamento que a equivalência achou, antes de qualquer apply.** `rel_saldo_itens_filiais` e `rel_mov_itens_filiais`
  (`0143`) são INVOKER e percorrem `public.itens` INTEIRO (o `cross join` dos níveis, o `from itens left join lancamentos`); o
  recorte de filiais só limita os LANÇAMENTOS. Para o operador, quem corta o catálogo das outras empresas é a RLS de `itens`.
  Na porta, a auxiliar roda com o dono de `relatorio_publico_dados`, que passa por cima da RLS — e a sessão de A via os itens
  de B (nome e grupo) com saldo zero. Corrigido na própria `0215` (nunca aplicada em banco algum; o lock foi regravado): os
  ramos `ler_saldo_itens` e `ler_mov_itens` filtram cada linha pelo item da empresa da sessão, e a asserção V18 ganhou o
  caso. **A lição, que vale para toda leitura futura da porta: a RLS não protege dentro da porta, e o filtro é por LINHA,
  escrito em cada ramo** — função que recorte "por filiais" mas varra uma tabela de negócio inteira repete o achado.
- **Positivas:** uma montagem só (corrigir um bug do relatório corrige os dois); o ao vivo volta pela porta sem client
  administrativo nem de sessão; nenhum nome de pessoa; o navegador não recebe id; o contador antigo e o cookie `wap_view`
  morrem.
- **Negativas / custo:** (a) a porta devolve ids internos da empresa a quem tem uma sessão (item 2 acima); (b) o texto livre
  sai, como nos gerados; (c) cada aba aberta refaz todas as leituras a cada 60 s (`ViewerAutoRefresh`) — o custo por render é
  medido; o contador da porta só pesa em `abrir`; (d) a leitura mais cara do conjunto (o as-of, com a cauda de ~3,2 s do
  fato 15) é a que mais perto do teto de 3 s do papel `anon` chega — medido em 30/11/2026: no ensaio, dentro da montagem (n = 10, Consolidado e a maior filial, com "Tudo" e com a faixa 1900→2999), o pior caso de cada um dos 25 pedidos ficou abaixo de 1,2 s (máx 1.173 ms); em produção, no banco (`pg_stat_statements`, as 2.633 chamadas da porta como `anon`), média 44,1 ms e máximo 402,5 ms — o teto de 3 s nunca foi tocado; cada pedido em série (n = 10) ficou abaixo de 364 ms no pior caso (o mais lento, `ler_tabela`); e a PÁGINA do ao vivo no app no ar teve, no Consolidado, p50 902 ms e máximo 1.458 ms e, numa filial, p50 432 ms e máximo 440 ms. Numa rodada da máquina do agente com a montagem concorrente, 5 pedidos passaram de 2,5 s no HTTP (máx 5,0 s, até `ler_filiais`, uma consulta trivial): é fila da concorrência da própria montagem, não execução da função (detalhe em `RELATORIO-F68B.md`); (e) as auxiliares não são executáveis por ninguém, então não entram na conta dos advisors de `anon` — o número vivo dos advisors é do relatório da fase.

### 21.6 O que **não** foi criado, de propósito

- **O relatório ao vivo com pendências na porta** (`pendencias: null` por desenho; A5/F6A) e o dashboard
  (`getUltimasMovimentacoes`), que não são do snapshot.
- **Qualquer leitura de pessoa pela porta**, mesmo anonimizada.
- **A lista de senhas e a escolha de empresa na gestão** — F69/F70.
- **O WAF e o limite na borda** — F73.
- **Prova positiva agendada da porta em produção** (uma senha só do smoke) — F73; a prova da fase usou uma senha de prova
  criada e revogada na janela (decisão 30/11-2).
- **Pedido genérico, SQL ou nome de tabela/coluna como parâmetro** — a lista de pedidos é FECHADA.

## 22. Emenda — A identidade por empresa: o que é da conta e o que é da empresa (F69 — 01/12/2026)

Status: **Aceita** (execução: `docs/prompts/F69-identidade-e-governanca-por-empresa-ultracode.md`; plano `docs/PLAN-F69.md`;
regras R-ACC-163 a R-ACC-178 da `docs/MATRIZ-REGRAS.md`; decisões 01/12-1, 01/12-2 e 01/12-3 do Johnny). Emenda aos §13 a
§18: o cargo já era POR EMPRESA (`membros`) e as RPCs de conta já recebiam `p_empresa` (F67); faltava a PORTA de entrada de
gente — o domínio de login, o convite, o link de acesso, o bloqueio de login — e a leitura de perfis.

### 22.1 Contexto

Com uma empresa, a conta e o vínculo eram a mesma coisa: o gatilho `handle_new_user` punha toda conta nova na legada como
operador, o convite de um e-mail que já existia gerava um link de RECUPERAÇÃO (quem abre o link define a senha da conta
inteira), e desativar alguém bania a conta no Supabase Auth. Com duas empresas, cada um vira um caminho para o admin da
empresa B mexer na conta de alguém da A: o link de B assume a senha de quem é de A; o ban de B tranca a pessoa fora de A; um
`ilike` sem recorte põe o funcionário do cliente A dentro do cliente B; e a tela de usuários enumerava o projeto Auth inteiro.

### 22.2 Decisão

1. **Duas camadas, e cada ato diz de qual é.**
   - **Da CONTA** (uma por pessoa, vale em todas as empresas): o login, a senha, o e-mail, o bloqueio de login do Auth, as
     sessões, a existência dela.
   - **Da EMPRESA** (uma linha por empresa em `membros`): o cargo, a situação (ativo/desativado) e os vínculos de filial.
   - Desativar é da empresa; trocar e-mail, gerar link e apagar são da conta — e por isso, quando a conta é de mais de uma
     empresa, são da **plataforma** (a regra que apagar e encerrar sessões já seguiam desde a `0189`, agora estendida à troca de
     e-mail e ao link de acesso).
2. **O domínio de login é dado da empresa** (`empresa_dominios`, deny-all) e o casamento é UMA função (`email_casa_dominio`,
   sufixo exato, sem curinga). O gatilho pergunta "ALGUMA empresa aceita?" — ele não sabe de que convite a conta veio —; o vínculo,
   a busca e a troca de e-mail perguntam "ESTA empresa aceita?". O conjunto é sempre escolhido pelo chamador; nenhum NULL vira
   "todas".
3. **O convite cria o vínculo; o gatilho só cria o perfil.** `vincular_conta` cria a membership na empresa do convite. O
   gatilho muda em DUAS etapas (13/11-2): `0222` (o domínio pela tabela, AINDA com a membership legada, porque o app que está no
   ar até o deploy grava o cargo por cima dela) e `0223` (só o perfil), depois do deploy, da Skew Protection esgotada e sem
   convite em voo. A contração não é opcional: sem ela, um convite da empresa B criaria a conta como operador da WAP.
4. **A conta compartilhada** (01/12-1 e 01/12-2). Convidar quem já tem conta em outra empresa VINCULA sem gerar link (a pessoa
   entra com a senha que já usa); o link de acesso de conta que também é de outra empresa só a plataforma gera; o bloqueio de
   login do Auth só entra quando a conta fica sem vínculo ativo em EMPRESA NENHUMA e só sai quando o primeiro volta.
5. **As decisões de Auth ficam no app, com a resposta do banco, e falham FECHADAS.** O Auth administrativo (`generateLink`,
   `updateUserById`, `deleteUser`) só se chama do servidor, com a chave de serviço; o banco não o alcança. Então o banco RESPONDE
   — de quem é a conta, se ela tem outro vínculo, se o domínio é aceito aqui, "tinha" e "tem" vínculo ativo, na MESMA transação
   e sob a trava por conta — e o app EXECUTA, por módulos puros (`src/lib/auth/convite.ts` e `conta-compartilhada.ts`). **Sem
   resposta, não executa**: a busca que falha não gera link (supor "é um desconhecido" é o caso que se quer impedir); a
   resposta de vínculos ausente não bane (banir às cegas trancaria a pessoa fora das outras empresas, e a membership já fechou o
   acesso a esta). O tipo do parâmetro impede o chamador de pular a decisão (`gerarLinkDeRecuperacao` só aceita uma
   `DecisaoComLink`; `aplicarLoginNoAuth` só uma decisão de `decidirLoginNoAuth`), e uma trava de mesa lê a fonte das actions.
6. **A divulgação mínima da busca por e-mail.** `conta_por_email(p_empresa, p_email)` devolve UMA linha. Desta empresa: se é
   membro, o cargo e a situação. De OUTRA empresa: **só o booleano** `tem_outra_empresa` — nunca qual empresa, nunca o cargo lá.
   `alvo_plataforma` é o papel global da conta (a plataforma é o Johnny, 13/11-1) e sai porque o convite e o link precisam
   recusar a conta da plataforma; é a única divulgação a mais. O admin de B descobre que "esta pessoa já tem conta no sistema" —
   o que a mensagem do convite já diz — e nada além.
7. **42501, não vazio.** Toda leitura e gestão por empresa recusa com `42501` quem não é administrador DA empresa, ANTES de
   qualquer leitura. A alternativa — devolver vazio — é indistinguível de "não há ninguém" e a tela mentiria ("nenhum usuário"
   para uma empresa que tem usuários). É a mesma doutrina das RPCs de senha da F68.
8. **A leitura de perfis é por colega.** A policy de `profiles` lê pelo conjunto `perfis_de_colegas()`: quem lê é membro ATIVO;
   quem é lido é colega, mesmo desativado (o histórico precisa do nome de quem saiu), e o próprio leitor. Uma única policy tocada.
9. **`queries/admin.ts` por empresa.** Toda função recebe `empresaId`, sem default; nenhuma enumera o Auth; a leitura do que só
   o Auth sabe (e-mail, último acesso, bloqueio) vem de uma função do banco que junta `auth.users` com os membros DA empresa.
   `fronteira-admin.test.ts` é allow-list desde o nascimento.

10. **Emendas da revisão adversarial (01/12/2026).**
    - **A conta da plataforma, no banco.** `vincular_conta` recusa (42501) a conta da plataforma a quem não é plataforma. A
      regra "só a plataforma vincula a plataforma" vivia só no app; agora o Postgres a impõe (a UI é a 2ª linha).
    - **A janela tem regra de nascimento.** A "membership do gatilho" só é aceita se nasceu na MESMA transação do perfil
      (`membros.created_at = profiles.created_at`), além de operador, ativa, sem filial, conta que nunca entrou e com menos de 10
      minutos. Depois da contração (`0223`) nenhuma membership nasce assim: a exceção se extingue sozinha.
    - **`tem_outra_empresa` sob a trava.** `vincular_conta` devolve `(tinha_vinculo_ativo, tem_vinculo_ativo,
      tem_outra_empresa)` lidos sob a trava por conta; o app não gera o link de recuperação quando `tem_outra_empresa` (fecha o
      TOCTOU entre a busca e o link). O booleano continua sem dizer QUAL empresa.
    - **`ativo_em_outra_empresa`.** `contas_da_empresa` devolve esse booleano (nunca qual): a tela de usuários distingue "login
      ainda permitido porque a conta está ativa em outra empresa" (esperado, regra 01/12-2) de "o ban falhou" (erro).
    - **Resíduo aceito: a corrida do Auth.** A corrida de ban/desban entre duas empresas agindo na MESMA conta ao mesmo tempo é
      ordenada, para as leituras do banco, pela trava advisory, mas não para as chamadas ao Auth feitas depois do commit.
      Inalcançável enquanto `empresaDaOperacao()` for sempre a WAP. **Destino: F70.**

### 22.3 Como funciona por baixo

- `0218` `empresa_dominios` + `email_casa_dominio`; `0219` `conta_por_email`, `contas_da_empresa`, `senhas_acesso_da_empresa`;
  `0220` `vincular_conta`, `definir_situacao_na_empresa`, `conferir_troca_de_email`; `0221` `perfis_de_colegas` + a policy;
  `0222`/`0223` o gatilho. Todas as novas com `security definer` (menos `email_casa_dominio`, invoker, sem EXECUTE a ninguém),
  `search_path = ''`, `revoke all … from public, anon, authenticated, service_role` + `grant execute … to authenticated`.
- **A trava por conta.** `vincular_conta` e `definir_situacao_na_empresa` tomam `pg_advisory_xact_lock(hashtext('conta_vinculos'),
  hashtext(alvo))` antes de ler o "tinha" (e o "tem" e o `tem_outra_empresa`): duas empresas desativando a mesma conta ao mesmo tempo, a segunda espera e vê a
  primeira — sem ela, cada uma leria o vínculo da outra ainda ativo e nenhuma baniria.
- **A janela da expansão.** Entre a `0222` e a `0223`, o gatilho ainda cria a membership legada (operador, ativa, sem filial).
  `vincular_conta` aceita essa "membership do gatilho" — de conta que nunca entrou, foi criada há menos de 10 minutos e teve a membership nascida com o perfil — e só ela;
  qualquer outra membership existente é recusada (23505). Não há porta para "reconvidar" quem já é membro: as travas de
  autoproteção moram em "Editar".
- **O app.** `convite.ts` decide o caminho do convite e do "Gerar novo link de acesso" a partir da resposta; `conta-compartilhada.ts`
  decide banir, desbanir ou nada. A trilha é gravada pelo app com a empresa ALVO (F67 decisão 1).

### 22.4 Por que assim — as alternativas descartadas

- **Vincular e gerar o link mesmo assim** (a conta de A recebe um link de B): descartada (01/12-1) — o admin de B poderia
  assumir a conta de quem é de A. **Recusar o convite** (só a plataforma vincularia): descartada — tornaria a plataforma o
  gargalo de toda contratação com o mesmo e-mail.
- **O ban global de hoje:** descartado (01/12-2) — desativar na empresa A tranca a pessoa fora da B.
- **Decidir tudo no banco** (o banco bane e gera o link): impossível — o Auth administrativo é HTTP com a chave de serviço, e a
  chave de serviço não entra no banco. **Decidir tudo no app** (ler `auth.users` pela API e decidir em TS): descartado — é o
  que enumerava o projeto inteiro e depende do GoTrue (o `listUsers` do ensaio está quebrado, 500, por uma conta de fixture com
  tokens NULL).
- **`getUserById` por membro** no lugar de `contas_da_empresa`: medido e descartado — N chamadas HTTP por carregamento e
  continua dependendo do GoTrue.
- **Um gatilho de UPDATE de e-mail em `auth.users`:** descartado (PLAN-F69 decisão 10). Ele só saberia "alguma empresa aceita o
  domínio" (mais fraco que a conferência por empresa); a exceção dele vira um 500 genérico no GoTrue ("Error updating user"),
  sem a frase; e o painel do Auth é da plataforma. A conferência é `conferir_troca_de_email`, antes de o app chamar o Auth.
- **A policy de leitura de `empresa_dominios` pelo admin, agora:** descartada — nenhum leitor pela API existe hoje, e uma
  policy nasceria com o piso `e_admin()` em conjunção (a doutrina da F66), mais uma para a F72. A F70 decide com a tela.

### 22.5 Consequências

- **Positivas:** a conta de A não é alcançável pelo admin de B por nenhum dos quatro caminhos (link, ban, e-mail, listagem); o
  login por domínio é dado e tem trava TS↔SQL; o auto-cadastro, enquanto ligado, só cria perfil sem vínculo.
- **Negativas / custo:** (a) o convite de conta de outra empresa não dá link — a pessoa precisa lembrar a senha; se esquecer, só a
  plataforma gera o link; (b) o domínio da empresa ainda é validado no formulário pelo espelho da WAP em TS (F70); (c) o
  cadastro público segue LIGADO nos dois projetos (medido em 01/12/2026) — desligar é do Johnny; (d) as contas dev continuam em
  `membros` (F69B) e, por isso, contam na trava do último administrador (12/11-3).

### 22.6 O que **não** foi criado, de propósito

- **A plataforma fora de `membros`**, `e_plataforma()`, `papel_atual()`, as funções de conjunto e `existe_outro_admin_ativo`: F69B.
- **A tela de domínios, a validação do formulário pelos domínios da empresa, "tirar da empresa", o seletor de empresa:** F70.
- **A leitura de `empresa_dominios` pela API** e qualquer policy nela.
- **Gatilho de UPDATE em `auth.users`**, console de SQL, função com tabela/coluna como parâmetro.
- **Escrita de identidade em produção fora das migrations** (nenhum convite, link, ban ou conta foi criada na fase).

## 23. Emenda — A plataforma como lugar próprio, fora de `membros` (F69B — 04/12/2026)

Status: **Aceita** (execução: `docs/prompts/F69B-plataforma-fora-de-membros-ultracode.md`; plano `docs/PLAN-F69B.md`; regras
R-ACC-179 a R-ACC-188 da `docs/MATRIZ-REGRAS.md`; decisões 01/12-4, 01/12-5 e 01/12-6 do Johnny). Emenda aos §15 a §17 e §22: o
cargo era POR EMPRESA (`membros`) e a plataforma, "o Johnny" (13/11-1), era um membro dev da WAP que a F62 copiou para
`plataforma_admins`. Faltava dar à plataforma um lugar que não fosse uma empresa.

### 23.1 Contexto

Enquanto houve uma empresa, "membro dev da WAP" e "a plataforma" eram a mesma coisa, e funcionava. Com duas, a forma antiga
quebra de três jeitos. **(a)** Uma conta que é membro da empresa A não é membro da B: para operar B, a plataforma teria de ser
membro das duas, e cada empresa nova exigiria uma membership nova, no cadastro de um cliente, para uma conta que não é de
cliente nenhum. **(b)** O cargo dev aparece na lista de usuários da empresa e conta na trava do último administrador: o admin da
empresa B veria a conta do Johnny como "usuário dele" e poderia tentar rebaixá-la ou apagá-la. **(c)** `e_plataforma()` exigia a
membership ativa na empresa legada, e 7 funções de observabilidade dependiam da legada: a plataforma não podia sair da WAP sem
perder o acesso ao sistema todo.

### 23.2 Decisão

1. **A plataforma é um lugar próprio: uma linha em `plataforma_admins` e um perfil não arquivado.** Não é membro de empresa nenhuma
   e o banco impede que seja (R-ACC-179): o CHECK `membros_sem_cargo_dev`, a guarda de `membros` e o gatilho simétrico, com a
   mesma trava por conta contra a corrida entre as duas tabelas. `e_plataforma()` decide só por isso (R-ACC-180).
2. **Ela é `dev` em TODA empresa** (01/12-4). O cargo dev que a plataforma exerce é o de NAVEGAÇÃO; o cargo POR EMPRESA, o que
   `membros` guarda e a tela oferece, são três (`admin`, `operador`, `consulta`). O ramo `where public.e_plataforma()` do piso
   e dos quatro conjuntos de empresa dá a ela todas as empresas e todas as filiais; as 62 policies não mudam de texto, porque o
   ramo mora DENTRO das funções que elas já chamam (a forma F59 não muda) (R-ACC-181).
3. **Ela NÃO conta na trava do último administrador** (01/12-5). A trava existe para a empresa não ficar sem quem a administre. A
   plataforma administra o sistema, não a empresa; se ela contasse, uma empresa poderia ficar só com a plataforma, sem
   administrador próprio, e nenhum cliente teria quem o representasse. Conta só o `admin` ativo, nas três camadas, e o escopo
   nulo recusa (R-ACC-183).
4. **O nome dela é PÚBLICO para os membros** (01/12-6): todo membro ativo de qualquer empresa lê o perfil de toda conta de
   `plataforma_admins`, arquivada inclusive (R-ACC-182). O histórico de uma empresa mostra "quem fez" (movimentação, termo,
   anotação, trilha), e a plataforma é autora de muitas dessas linhas (872 das 4.038 movimentações de produção). Se o nome fosse
   privado, o histórico mostraria um autor em branco justamente para as ações mais sensíveis (reset, import, correção). O que a
   decisão expõe é pouco: o nome de duas contas de suporte, e só o perfil (a plataforma não tem linha em `membros`, então cargo e vínculo não existem para ler).
5. **O cargo dev não se concede por empresa, e a conta da plataforma não é gerida por empresa — nem por ela mesma**
   (R-ACC-184). Conceder e tirar a plataforma é por migration, com a prova conta a conta (RUNBOOK, Anexo F69B). "Ninguém age
   sobre o próprio acesso, nem o dev" ganhou o par "nenhuma empresa gere a conta da plataforma".
6. **A observabilidade lê o sistema** (R-ACC-185): nenhuma função de `public` chama `empresa_legada()` depois da `0229`; sobra
   o literal em duas permanentes.
7. **Expandir, esperar, contrair** (13/11-2). A expansão (`0224`–`0229`) entra com as memberships dev ainda no lugar e é inerte
   para quem opera; o app novo lê o cargo da plataforma por `papel_na_empresa` e funciona nos dois estados; só depois do deploy,
   de 12 h de Skew Protection e de uma simulação limpa em produção entra a contração (`0230`), com backup por coluna das 8 linhas
   (R-ACC-186, R-ACC-187).
8. **O rollback tem DUAS partes e começa pelo banco** (R-ACC-188). O inverso exato do apply "expansão → deploy → contração" é
   "desfazer a contração → revert e deploy → desfazer a expansão". A ordem genérica "o app primeiro" tranca a plataforma fora a
   partir do estado contraído.

### 23.3 Como funciona por baixo

- `0224` `e_plataforma`; `0225` `papel_atual`, `empresas_do_membro`, `empresas_de_escrita`, `empresas_de_admin`,
  `unidades_de_escrita`; `0226` `perfis_de_colegas`; `0227` `existe_outro_admin_ativo` (sem default); `0228` `exigir_gestao_de`,
  `vincular_conta`, `profiles_guarda_dev`; `0229` as cinco de observabilidade; `0230` a contração, `membros_guarda_dev` e
  `plataforma_admins_fora_de_membros`. Todas `security definer`, `search_path = ''`; a função nova é de gatilho, sem EXECUTE para
  ninguém.
- **O ramo é `union`, não `union all`**, e a membership fica byte a byte: na expansão a membership dev e o ramo da plataforma
  devolvem a mesma WAP, e a visão conta a conta não muda. Depois da `0230`, o CHECK torna o `'dev'` das listas de membership
  inalcançável (código morto, fora do escopo).
- **A forma F59** (a doutrina da F66): o ramo não tem coluna, é filtro pseudoconstante; a função é avaliada uma vez por statement
  (InitPlan). O custo novo para o membro comum é uma chamada a `e_plataforma()` (duas chaves primárias) por InitPlan; a régua é
  p50 dentro de +20% ou +0,5 ms.
- **`existe_outro_admin_ativo` falha FECHADO.** Escopo nulo dá `false` (nunca NULL, que faria o `if … and not … then raise`
  falhar aberto). Isto emenda a R-ACC-51, que era do mundo do default legado.
- **A contração** é um único `do` (o CI aplica em autocommit): a trava das duas tabelas, a janela oficial, o backup + apagar num
  CTE de um comando só, e duas pós-condições. A trilha é `backups_migration` e a ata: a migration não tem sessão, então não há autor
  para `eventos_admin`.
- **Por que a contração é migration separada, e a guarda de `membros` nela.** Se o CHECK e o gatilho nascessem na expansão, o
  rollback teria de devolver as memberships dev ANTES de desfazer as guardas, o que inverte a ordem da regra 10.

### 23.4 Por que assim — as alternativas descartadas

- **A conta do dia a dia continuar membro da WAP como admin e só a outra virar plataforma:** descartada (01/12-4). Ela perderia o
  cargo dev e a "dev sou só eu" (13/11-1) ficaria pela metade.
- **A plataforma valer como administrador de toda empresa na trava:** descartada (01/12-5). Deixaria uma empresa sem admin próprio.
- **O nome da plataforma legível só onde ela é autora de alguma linha:** descartada (01/12-6). É mais restrito, mas mais caro no
  banco: a policy de `profiles` passaria a perguntar, por empresa e por autor, se a plataforma escreveu ali.
- **O conjunto da plataforma "nenhuma empresa até a F70 escolher":** descartada. A plataforma, que opera a WAP hoje, ficaria sem
  ler nada no instante da contração.
- **Manter o `'dev'` fora das listas de membership agora (a decisão 2 do plano):** substituída. As funções só GANHAM o ramo da
  plataforma; as âncoras das mutações seguem únicas e o rollback é trivial.
- **Um CHECK que olhe `plataforma_admins`:** impossível (CHECK não lê outra tabela, manual do PG 17); por isso os dois gatilhos.
- **O `F69B-desfaz.sql` único, com "o app primeiro":** descartado pela revisão adversarial. Tranca a plataforma fora (o app velho lê
  a membership).
- **O bloco canônico de backup da F63 antes do `DELETE`:** o classificador o reprova ("bloco de backup sem o comando que ele
  protege"); afrouxar o classificador é proibido. O CTE de um comando só, dentro do `do`, passa.

### 23.5 Consequências

- **Positivas:** as duas contas somem da lista de usuários e da trava; uma empresa nova não precisa de membership para a plataforma
  operá-la; o admin de uma empresa não alcança a conta do suporte por nenhuma tela ou RPC; o histórico continua mostrando quem foi; a
  observabilidade não depende mais de uma empresa.
- **Negativas / custo:** (a) a plataforma só se concede e se tira por migration (sem tela, de propósito); (b) toda empresa precisa de
  um admin próprio: a primeira empresa nova nasce com um (F73); (c) o resumo de integridade é do sistema, e com duas empresas um
  membro de A veria os totais de B (só contagem; F73); (d) quem recriar `papel_atual` ou uma função de conjunto precisa manter o
  ramo da plataforma (a F72 em especial); (e) o DML do `service_role` em `plataforma_admins` não foi revogado (backlog).

### 23.6 O que **não** foi criado, de propósito

- **A tela da plataforma:** a lista das contas, a escolha de empresa, a marca "suporte do sistema" (F70).
- **Botão ou RPC para conceder ou tirar a plataforma.** Console de SQL, função com tabela/coluna como parâmetro.
- **Uma segunda empresa real, o resumo por empresa, o primeiro admin de empresa nova** (F73).
- **A revogação do piso** (F72, que precisa preservar o ramo da plataforma) e as frases do `CLAUDE.md` da raiz (F71).
- **A limpeza do código morto** do `'dev'` em `apagar_usuario`, `definir_papel_usuario` e `definir_status_usuario`.
- **Escrita de identidade em produção além da `0230`** e da simulação desfeita: nenhum convite, vínculo, link ou ban foi criado.

## 24. Emenda — A empresa da sessão: o banco escolhe, o cookie só seleciona (F70 — 07/12/2026)

Status: **Aceita** (execução: `docs/prompts/F70-empresa-da-sessao-ultracode.md`; plano `docs/PLAN-F70.md`; regras R-ACC-189 a
R-ACC-198 da `docs/MATRIZ-REGRAS.md`; decisões 07/12-1, 07/12-2 e 07/12-3). Emenda aos §15, §17, §22 e §23: desde a F67 o cargo
era POR EMPRESA e toda RPC recebia `p_empresa`, mas o TS só conhecia a empresa legada (`empresaDaOperacao()`, a WAP explícita).
Faltava a empresa ESCOLHIDA da sessão.

### 24.1 Contexto

Com uma empresa só, "a empresa da operação" e "a WAP" eram a mesma coisa. Desde a F66 a leitura é por CONJUNTO (a plataforma, a
conta compartilhada e o membro de duas empresas enxergam linhas das duas), mas o app pedia o cargo sempre na legada e lia filiais,
catálogos, a fila e o Consolidado sem empresa. Com a segunda empresa, isso dá três defeitos: **(a)** o cargo errado (o admin de A
que é consulta em B seria admin na tela de B); **(b)** a tela misturada (o Consolidado de quem alcança A e B soma as duas, e um
relatório gerado de A levaria dado de B, aberto a membros só de A — o único achado crítico da revisão do plano); **(c)** a escrita
na empresa errada (a filial nova, o motivo, o item, o kit nasceriam na legada mesmo quando quem escreve estava olhando B).

### 24.2 Decisão

1. **Quem decide a empresa é o banco** (R-ACC-189). `contexto_da_sessao(p_empresa)` devolve uma linha por empresa que a sessão
   alcança (`empresas_do_membro()`: membership ativa, ou a plataforma em todas — o ramo da §23), com o cargo NELA
   (`papel_na_empresa`) e UMA escolhida: `p_empresa` se for alcançável, senão a primeira (`created_at`, `id`). Sem empresa, zero
   linhas. A função não tem coluna `empresa_id` (as varreduras de leitura de `empresa_id` não a confundem com o acervo).
2. **O cookie `empresa_escolhida` só SELECIONA** (R-ACC-190). O valor chega ao banco como `p_empresa`; um cookie forjado cai na
   primeira. Gravado só pela action `escolherEmpresa`, DEPOIS de o banco confirmar a empresa pedida; apagado só pelo logout; lido
   só por `src/lib/empresa/contexto.ts`; nunca pelo `proxy.ts` (a doc do Next 16: o proxy faz checagem otimista).
3. **A empresa chega à action pela guarda** (R-ACC-191). `exigirPapel`, `exigirAdmin` e `exigirDev` leem o contexto uma vez e
   devolvem `{ papel, empresaId }` = a escolhida; `exigirEscrita` e `exigirEscritaEm` leem o cargo NA EMPRESA DAS FILIAIS (o
   contexto relido com `p_empresa` = a delas quando não é a escolhida) e recusam o lote que mistura filiais de duas empresas. A
   action usa `aut.empresaId` e não relê a sessão: o `cache()` do React não é garantido dentro de Server Action, e o desenho não
   depende dele.
4. **A empresa do render viaja com o formulário** (R-ACC-192). Toda escrita de destino S (sem filial: gestão, catálogos, o reset
   "tudo", o import, o colaborador sem filial) recebe num campo oculto a empresa com que o Server Component a desenhou; diferente
   da escolhida → "A empresa mudou em outra aba. Recarregue a página." e nada é gravado.
5. **O recorte da empresa separa a vista da tela do filtro da consulta** (R-ACC-193). Sem filtro, a vista continua `todas` (os
   chips e os textos de hoje); a consulta traduz o `todas` pela família da FONTE: tabela com `empresa_id` → a igualdade
   (`daEmpresa`); view sem `empresa_id` → o `in` de todas as unidades da escolhida; os conflitos → `eq('empresa')`. O slug de
   filial é único só dentro da empresa (`0170`): o filtro por slug converte para id antes de chegar à consulta.
6. **Os leitores diretos leem a escolhida** (R-ACC-194): catálogos, busca, sugestões, o painel, o gerado aberto (pela empresa do
   PRÓPRIO gerado), a fonte do relatório com o Consolidado, as listas de gestão, o `/dev` e a Zona destrutiva. O helper
   `daEmpresa` é o único trecho com o literal da coluna nas leituras, e uma trava varre e conta cada leitura direta.
7. **O registro de outra empresa** (R-ACC-195). A rota que abre um registro por id consulta COM a igualdade; vazia, pergunta só a
   empresa do registro (`empresaDoRegistro`, sob a RLS) e decide: outra alcançável → o aviso "Este registro é da …" com "Abrir na
   …", sem nenhum campo do registro; não alcançável ou inexistente → 404. A metadata segue a mesma regra (título genérico).
8. **O seletor e a troca** (R-ACC-196). O campo "Empresa" aparece só com 2 ou mais alcançáveis. A troca tem dois modos — `trocar`
   (a rota de um registro volta para a lista da área; os parâmetros de registro saem) e `abrir-registro` (a própria rota) — e só
   caminho interno remontado (sem redirecionamento aberto).
9. **As views com `filial_id` e os índices de lista** (R-ACC-197). `v_estoque_atual`, `v_pendencias` e `v_fila_pendencias` ganham
   `filial_id` no fim (não `empresa_id`: a 7c de `empresa_no_acervo.sql` proíbe a coluna em view do acervo), com
   `security_invoker` repetido. Cinco índices com `empresa_id` na frente e a ordem da lista em seguida.
10. **O rollback é o app primeiro** (R-ACC-198): o app novo chama a função em todo request.

### 24.3 Como funciona por baixo

- `0231` `contexto_da_sessao` (`stable`, `security definer`, `search_path = ''`; `revoke` de `public`, `anon`, `authenticated` e
  `service_role`, `grant execute` só a `authenticated`). Custo: N chamadas a `papel_na_empresa` para N empresas alcançáveis (hoje
  N = 1).
- **Os três desfechos no app** (`contextoDoApp()`): `ok`; `semEmpresa` (zero linhas — o mesmo tratamento da sessão sem perfil
  ativo, `/login`); `falha` (erro da RPC — `MSG_FALHA_AO_CONFERIR`, e o layout NÃO desloga: relogar não conserta rede, a lição da
  F21).
- `Permissoes` ganha `empresaId` e `podeLer` = há empresa escolhida e cargo nela.
- A chave do navegador (rascunhos, "visitados", o canal de tempo real) usa o slug da escolhida: a WAP continua `'wap'`.

### 24.4 Por que assim — as alternativas descartadas

- **O cookie decidir a empresa (validado só pelo formato):** descartado. Conferir o formato não é conferir o direito.
- **A empresa por `?empresa=` na URL:** descartada (fora da área logada só a porta pública tem a empresa no caminho). O link
  colado por outra pessoa trocaria a empresa de quem o abre.
- **O recorte como lista de filiais da escolhida:** descartado pela revisão. Mudaria a tela da WAP (os chips) e somaria slugs
  iguais de empresas diferentes.
- **Só mostrar o nome da empresa na confirmação, sem a empresa do render:** não impede a gravação na empresa errada.
- **Ler a sessão de novo dentro da action:** a guarda e o corpo leriam momentos diferentes; e o memo não é garantido.

### 24.5 Consequências

- **Positivas:** a tela de quem alcança duas empresas mostra uma só; a escrita sem filial nasce na escolhida e a com filial na da
  filial; o forjado é inerte; a WAP não vê mudança.
- **Negativas / custo:** (a) toda leitura do acervo ganha uma condição (a igualdade ou o `in` das unidades); os índices novos são
  o custo dela; (b) um formulário aberto antes de uma troca em outra aba recusa o envio (a pessoa recarrega); (c) a escrita numa
  filial que não é da escolhida custa uma leitura a mais da empresa da filial.

### 24.6 O que **não** foi criado, de propósito

- **A cara da empresa** (marca, cor, máscara de patrimônio, a UI da trava de termo): F70B.
- **A governança na tela** (domínios, "Tirar da empresa", a lista das contas da plataforma, o "suporte do sistema" no histórico):
  F70C.
- **`?empresa=` na URL**, empresa no `proxy.ts`, cache persistente do contexto (`"use cache"`/`unstable_cache` vazariam a empresa
  entre sessões).
- **A segunda empresa real** (F73) e a revogação do piso (F72).

## 25. Emenda — A cara da empresa: a marca descreve, o banco decide (F70B — 08/12/2026)

Status: **Aceita** (execução: `docs/prompts/F70B-cara-da-empresa-ultracode.md`; plano `docs/PLAN-F70B.md`; regras R-ACC-199 a
R-ACC-206 da `docs/MATRIZ-REGRAS.md`; decisões 08/12-1 a 08/12-4). Emenda ao §24: a F70 deu ao app a empresa ESCOLHIDA, mas a tela
continuava com a cara da WAP para todo mundo — o chip amarelo dizia `WAP`, a aba "Estoque TI WAP", o patrimônio só aceitava 7
dígitos e o botão "Gerar termo" aparecia para uma empresa que o banco recusaria.

### 25.1 Contexto

Com a segunda empresa, o cliente dela veria a sigla, a cor e as frases de outra empresa e clicaria num botão que sempre falha. A
F70B põe a cara da empresa escolhida onde o cliente a lê. Três condições não se negociam: nada muda para quem opera a WAP (mesmos
pixels, título, textos e régua); a cor nunca derruba o contraste nem a língua funcional (selo, âmbar de pendência, vermelho
destrutivo, gráficos); e nenhuma segunda empresa em banco vivo (a prova é de fixture). A marca não é autorização.

### 25.2 Decisão

1. **A marca descreve; o banco decide** (R-ACC-199). A sigla (`empresas.sigla`, `0237`), a cor (`cor_acento`), a régua
   (`patrimonio_digitos`) e o `emite_termo` chegam pela função nova `contexto_com_marca` (`0238`), que faz a mesma escolha da
   `contexto_da_sessao` e devolve a marca e a régua de CADA empresa alcançável. Nenhuma guarda, policy ou função de acesso as lê.
2. **A cor veste SÓ a moldura** (R-ACC-200, 08/12-1). O chip, o topo, o menu do usuário, a barra de progresso e o cabeçalho da
   porta levam a cor da empresa; conteúdo, selos, âmbar, destrutivo e gráficos ficam como estão. Seis arquivos, nove usos, contados.
3. **O contraste é por construção e nenhum valor do banco vai ao CSS** (R-ACC-201). `derivarCoresDaMarca` garante três pares no hex
   final; o `<style>` é montado só com o tipo que ela produz.
4. **A régua do patrimônio é a da linha da empresa e fica no TypeScript** (R-ACC-202): as funções recebem o formato sem padrão; as
   actions o tiram da empresa da guarda; o banco só barra sanidade (decisão 5 da F56).
5. **O termo na tela vem da lista do banco** (R-ACC-203): `emite_termo` lido de `empresas_com_modelo_de_termo()`; a frase no lugar
   do botão é a do gatilho da `0192`.
6. **As telas sem sessão ficam com a WAP até a F73; a porta mostra a marca do endereço; o nome do sistema e o crédito são do
   produto** (R-ACC-204, 08/12-3 e 08/12-4). O pedido `marca` de `relatorio_publico_dados` (`0239`) responde sem sessão, pela lista
   branca, sem função `anon` nova.
7. **As views de colaboradores por empresa, a trava 8 por consulta** (R-ACC-205): o que a F70 deixou.
8. **O rollback é o app primeiro** (R-ACC-206); a função antiga sai numa contração própria (`0241`, planejada).

### 25.3 Por que assim — as alternativas descartadas

- **Por que a cor só veste a moldura.** A moldura tem uma superfície conhecida: o cromo escuro `#111110`, o mesmo pixel nos dois
  temas, onde o contraste de qualquer cor se resolve por construção. O conteúdo acompanha o tema, e uma cor de marca sobre o fundo
  claro reprova o contraste em boa parte do espaço de cores (o próprio amarelo da WAP dá 2,17:1 contra 3:1 exigido). A cor em
  gráfico mudaria o sentido de uma série entre empresas, e a de selo ou de pendência trocaria a língua funcional por marca.
  Descartado: cortar a peça e manter o amarelo para todas (08/12-1 escolheu a cor); estender a cor ao conteúdo (a dívida de contraste
  fica no backlog, com o número).
- **Por que a régua fica no TypeScript.** A ficha de origem pedia a régua na RPC e um CHECK de formato na coluna. A decisão 5 da F56
  fez do TS o único dono do FORMATO do patrimônio: um regex no banco seria um segundo dono que diverge, e regex vindo de parâmetro
  dentro de `!~` é superfície de ReDoS. O banco guarda o número (1 a 12) e barra o absurdo; o TS lê da linha da empresa, nunca de
  entrada. Descartado: régua em parâmetro de RPC; CHECK de formato.
- **Por que as telas sem sessão ficam com a WAP até a F73.** Sem sessão não há empresa: o login não sabe quem entra. As alternativas
  eram a marca neutra do produto, que trocaria o login da WAP hoje, e a última empresa do aparelho, que vazaria a identidade de
  quem usou o aparelho antes. A WAP é a única empresa real; a decisão volta com o cliente real (08/12-4). A porta é diferente: o
  endereço diz a empresa.
- **Por que o crédito e o nome do sistema são do produto.** "Estoque TI" e "Desenvolvido por vmatusita" são a assinatura do produto,
  iguais para todo cliente (08/12-3). Configurável por empresa abriria uma tela e uma tabela para um texto que o produto assina.
- **Por que uma função nova e não uma coluna a mais.** `create or replace` não muda o tipo de retorno de uma `returns table`, e a
  forma Zod da F70 é estrita: o app velho quebraria na janela. Expandir, trocar o app e contrair (`0241`) mantém zero janela.
- **Por que a sigla é coluna e não `config`.** Precisa do CHECK de forma; `config` é objeto livre.
- **"Filial" × "unidade" (08/12-2).** Fica "filial" para todas: a troca custaria 578 ocorrências e 426 asserções da ajuda, sem pedido
  de cliente; volta na F71.

### 25.4 Consequências

- **Positivas:** cada empresa vê a sigla e a cor dela no topo e na aba, o exemplo de patrimônio na régua dela e a explicação no lugar
  do botão que falharia; uma cor malformada ou hostil no banco vira o padrão e não chega ao CSS; a porta mostra a marca do endereço;
  a WAP não vê mudança.
- **Negativas / custo:** (a) uma coluna e uma função a mais por request (a leitura do contexto traz a marca; o `generateMetadata`
  compartilha o `cache()` do request); (b) o conteúdo continua no amarelo da casa — uma empresa de azul vê o chip azul e a aba
  ativa amarela; (c) mudar a sigla, a cor ou a régua de uma empresa é migration (não há tela até a F73); (d) a janela entre a
  expansão e a contração tem duas funções de contexto.

### 25.5 O que **não** foi criado, de propósito

- **Tela de edição de sigla, cor ou régua.** Por migration, com o roteiro do RUNBOOK (Anexo F70B); nunca a da WAP nesta fase.
- **A cor fora da moldura**, a marca neutra do produto nas telas sem sessão, a configuração do crédito por empresa.
- **"Unidade" no rótulo.** **A governança na tela** (F70C). **A segunda empresa real e as telas sem sessão com o cliente real**
  (F73). **A spec e o `CLAUDE.md` da raiz** (F71).

## 26. Emenda — A governança na tela: o vínculo se encerra, o domínio é da plataforma, o login se reconcilia (F70C — 09/12/2026)

Status: **Aceita** (execução: `docs/prompts/F70C-governanca-na-tela-ultracode.md`; plano `docs/PLAN-F70C.md`; regras R-ACC-207 a
R-ACC-215 da `docs/MATRIZ-REGRAS.md`; decisões 09/12-1 a 09/12-4). Emenda ao §22, ao §23 e ao §25: a F69 deu à empresa a identidade
por conta, a F69B tirou a plataforma de `membros` e a F70B pôs a cara da empresa na tela, mas a administração dela continuava
incompleta. Não havia como TIRAR uma pessoa (só desativar: a linha ficava na lista para sempre), os domínios que a empresa aceita só
mudavam por migration, a conta compartilhada entre duas empresas podia terminar bloqueada por uma corrida, e as contas do suporte do
sistema não tinham lista nem rótulo confiável.

### 26.1 Contexto

Com a segunda empresa, quem administra a empresa A precisa poder dizer "esta pessoa não é mais daqui" sem mexer na conta (que pode ser
de B), sem apagar o nome dela do que ela fez em A e sem trancá-la fora de B. A empresa nova também chega com os domínios dela, e quem
os configura não é o administrador dela. Duas condições não se negociam: nada muda para quem opera a WAP (a lista de usuários é a mesma
conta a conta, o texto do convite é o mesmo byte a byte), e nada é escrito em banco vivo além do que a fase põe (seis migrations
aditivas; nenhuma forma de retorno muda, então não há contração).

### 26.2 Decisão

1. **Tirar encerra o vínculo; não o apaga** (R-ACC-207, 09/12-1). `membros.encerrado_em` com o CHECK `membros_encerrado_inativo`;
   `tirar_da_empresa` tira as filiais de escrita, recusa o último administrador e encerra a linha, tudo no banco, na janela da gestão.
   O encerrado já era "inativo" para todo conjunto que dá acesso, então nenhuma função de acesso mudou.
2. **O convite reabre a MESMA linha** (R-ACC-208). `vincular_conta` reabre a encerrada com o cargo e as filiais do convite; para o app o
   encerrado responde como não-membro (`conta_por_email`). "Reativar" um encerrado é recusado com a frase que manda convidar de novo.
3. **O domínio é lido pelo administrador da empresa e escrito só pela plataforma** (R-ACC-209, 09/12-2). A aba "Domínios" e as três
   funções (`dominios_da_empresa`, `acrescentar_` e `retirar_dominio_da_empresa`); a trilha vai na mesma transação; o último domínio
   não sai. O formulário do convite e o da troca de e-mail validam pela lista da empresa da guarda, e o banco continua a garantia
   (R-ACC-210); o espelho TS da WAP fica só para a ajuda até a F71.
4. **O login se reconcilia com o banco** (R-ACC-211, 09/12-3). A regra do desejado é uma só (bloqueada ⇔ tem vínculo e nenhum ativo),
   escrita no banco (`login_bloqueio_desejado`, `login_bloqueado_desejado`) e no app (`login-desejado.ts`); depois de escrever no
   Auth, a action relê o desejado do banco e corrige, até três escritas.
5. **A 14ª checagem, `login_divergente_do_vinculo`, fica no diagnóstico do `/dev`, fora do alarme** (R-ACC-212).
6. **A lista da plataforma é só da plataforma, e o rótulo "(suporte do sistema)" sai de um conjunto** (R-ACC-213 e R-ACC-214, 09/12-4):
   `contas_da_plataforma()` e `ids_do_suporte_do_sistema()`; a heurística saiu.
7. **O rollback é o app primeiro, e o arquivo recusa se perderia estado** (R-ACC-215).

### 26.3 Por que assim — as alternativas descartadas

- **Por que o vínculo é encerrado e não apagado.** O nome da pessoa no "Quem fez" depende de a linha de `membros` existir:
  `perfis_de_colegas` mostra o nome de quem é membro de uma das empresas do leitor, em qualquer situação. Apagar a linha faria o nome
  de quem agiu em A sumir do histórico de A, e toda leitura de autor teria de aprender a procurar o ex-membro em outro lugar.
  Encerrar é uma coluna nula e um CHECK: o encerrado é um inativo com data, e nenhuma função de conjunto, nenhum cargo e nenhuma
  policy mudaram. Também permite o reconvite sem recriar nada: a mesma linha reabre. Descartados: apagar a linha (perde o nome e a
  data); um novo valor de situação (toda função que testa `ativo` teria de aprender o terceiro estado); uma tabela à parte de
  ex-membros (duas fontes para o mesmo nome).
- **Por que o encerrado ainda conta como "tem outra empresa".** O link de recuperação define a senha da CONTA INTEIRA (01/12-1): quem
  é, ou já foi, de outra empresa só o recebe pela plataforma. O custo é raro (quem foi tirado de A sem nunca ter entrado e é
  convidado por B não recebe link de B, e B ouve o aviso que manda procurar a plataforma) e mudar isso seria mudar a regra 01/12-1,
  que esta fase não muda.
- **Por que só a plataforma escreve domínio.** O domínio decide quem pode entrar em uma empresa: o administrador dela, que convida,
  poderia abrir a porta para qualquer e-mail, e o que o convite aceita é configuração de acesso, não rotina de operação. A leitura é
  do administrador porque é ele quem convida e precisa saber o que o formulário aceita. Descartadas: a escrita pelo administrador da
  empresa (ele definiria o próprio perímetro); uma policy de leitura em `empresa_dominios` (nasceria com o piso e seria mais uma para
  a F72; a tabela segue deny-all e a leitura é função com guarda). O último domínio não sai porque sem domínio ninguém novo entra pelo
  convite: fechar a porta de uma empresa é decisão maior que um clique, e a plataforma que quiser faz por migration.
- **Por que a trilha de domínio vai na mesma transação.** A escrita é rara, da plataforma, e configuração de acesso: uma trilha que
  pode faltar se o app cair entre a RPC e o registro não serve. Os verbos vão em `ACOES_ADMIN`; a ajuda de usuários monta a lista de ações
  auditadas desse mesmo vocabulário (`ACOES_AUDITADAS`), então os três verbos aparecem nela sem exceção nenhuma no teste da ajuda (o
  PLAN previa uma exceção nominal, `SEM_PROSA_ATE_A_F71`, que a medição mostrou desnecessária — ata F70C (b)); a prosa de "Tirar da
  empresa" e da aba "Domínios" é da F71.
- **O protocolo da reconciliação.** A trava por conta do F69 ordena as LEITURAS do banco, mas a chamada ao Auth acontece depois do
  commit, e duas ações concorrentes na mesma conta podiam terminar com o Auth igual ao de quem escreveu por último, não ao do último
  commit (A desativa, B reativa: a pessoa trancada fora de B com o vínculo ativo lá). O protocolo não tenta ordenar o Auth: compara
  VALOR, sem versão por conta. Quem escreveu relê o desejado do banco (o commitado) e, se difere do escrito ou a escrita falhou,
  escreve o lido e relê, até três escritas; releitura sem resposta e "não convergiu" param e registram. O argumento é pela última
  escrita bem-sucedida: a ação dela releu depois e leu o próprio valor, senão teria escrito de novo; um commit depois da releitura
  que mudasse o desejado escreveria depois dela, e portanto não é a última. Logo, ou o Auth é o desejado depois do último commit, ou
  alguma ação registrou a falha e avisou. `login-desejado.test.ts` roda as nove corridas (E1–E9 do plano) com um Auth e um banco
  falsos em ordem controlada.
- **O resíduo que sobra, declarado.** (a) Uma escrita que o cliente deu por falha (timeout) mas o Auth aplicou depois da última
  releitura. (b) A janela entre a escrita no Auth e a releitura, em que o Auth está, por instantes, num valor que o banco já não
  deseja; a pessoa pode ver uma recusa de login ou uma entrada tardia por esse intervalo. (c) O desfecho "não convergiu" e o "sem
  releitura": ficam registrados na trilha de erros e o administrador é avisado, mas ninguém corrige sozinho. A rede dos três é a 14ª
  checagem, que conta as contas cujo Auth difere do desejado; ela não corrige, a decisão é conta a conta pelo histórico do vínculo.
  Descartadas: uma versão por conta (o argumento só precisa da última escrita, e a versão pediria coluna e trava novas); escrever no
  Auth dentro da transação do banco (o Auth não participa dela); um trabalho agendado que corrige sozinho (escrita de identidade sem
  decisão de ninguém).
- **Por que a 14ª checagem fica fora do alarme.** O "antes" mediu 1 no ensaio (uma conta desativada e não bloqueada no Auth:
  liberada sem vínculo ativo; não identificada nem corrigida — escrita de identidade em banco vivo está fora) e 0 em produção. O alarme trata chave sem linha de base como achado, e pôr a base em 1 seria aceitar o achado sem o
  Johnny; por isso a chave só conta, no card de integridade do `/dev`, marcada "fora do alarme". Entrar no alarme é o molde F64
  inteiro num commit só, e a decisão é dele.
- **Por que a lista da plataforma fica no `/dev`.** É a zona da plataforma (a rota já só abre para ela, e o cargo dev não existe em
  `membros`); a lista é só leitura e carrega e-mail e último acesso de contas que não pertencem a empresa nenhuma, o que a empresa não
  deve ver. Em Administração › Usuários a empresa ficaria vendo, ou sendo tentada a gerir, a conta que não é dela (R-ACC-184).
  Conceder ou tirar o acesso da plataforma segue por migration (Anexo F69B): a tela não ganha botão.
- **Por que o rótulo sai de um conjunto e não de uma regra de leitura.** A heurística anterior ("sem membership em empresa nenhuma")
  rotulava também o perfil de auto-cadastro que nunca entrou numa empresa. O conjunto `ids_do_suporte_do_sistema()` é a mesma régua do
  3º ramo de `perfis_de_colegas` e é lido uma vez por request; se a leitura falha, o rótulo some (cosmético) e o acesso não muda.

### 26.4 Consequências

- **Positivas:** a administração tira a pessoa da lista sem perder o nome dela no histórico e a traz de volta com um convite; os
  domínios de cada empresa são conferidos na tela, e a plataforma os muda sem migration, com trilha; a conta compartilhada fecha no
  estado certo ou avisa; o "(suporte do sistema)" deixa de errar em perfil de auto-cadastro; a WAP não vê mudança.
- **Negativas / custo:** (a) uma RPC a mais por ação que escreveu no Auth (a releitura), e uma chamada a mais ao Auth só quando a
  primeira escrita não bate; (b) mais oito funções `security definer` para `authenticated` (o advisor correspondente sobe 8, pelo
  desenho, declarado antes do apply); (c) a conta tirada de todas as empresas não aparece em lista nenhuma (backlog); (d) a ajuda
  continua retrato da WAP e não fala do tirar nem da aba Domínios (F71); (e) o desfazer recusa enquanto houver linha encerrada ou
  domínio fora do seed.

### 26.5 O que **não** foi criado, de propósito

- **Apagar a linha do vínculo, ou um terceiro valor de situação.** **Policy de leitura em `empresa_dominios`.**
- **Escrita de domínio pelo administrador da empresa**, e o console de SQL para a plataforma (proibido, §14).
- **Versão por conta no Auth, escrita do Auth dentro da transação, ou correção automática da divergência.**
- **A 14ª chave no alarme.** **Botão de conceder ou tirar a plataforma na tela.**
- **A criação de empresa pela tela, o primeiro administrador dela e o cadastro público** (F73). **A prosa da ajuda e o `CLAUDE.md` da
  raiz** (F71). **As funções novas no piso de policies** (F72).

---

## 27. Emenda — A leitura é o recorte sozinho: o piso sai das 19 (F72 — 10/12/2026)

**Status:** aceita e aplicada (migrations `0249`–`0253`, ADITIVAS). Detalhe: `MATRIZ-REGRAS.md`, emenda F72 (R-ACC-223 a R-ACC-229);
plano e prova: `PLAN-F72.md`; o apply e o rollback: `RUNBOOK-BANCO.md`, Anexo F72.

- **Decisão.** As 19 policies "leitura operador" de SELECT de `public` perdem o termo `(select public.papel_atual()) is not null`
  e leem só por `empresa_id = any (array (select public.empresas_do_membro()))` — mesmo nome, mesmo `to authenticated`, `alter policy`
  literal, em cinco lotes. É o passo que a §16 (item 1) deixou anotado: "tirar o piso é a F72". As frases da §16 sobre o piso
  "em conjunção" e "continua avaliado em toda leitura até a F72" ficam como foram escritas, na data delas.
- **Por que pode.** `papel_atual()` e `empresas_do_membro()` filtram pela MESMA membership ativa com o perfil vivo (e a plataforma
  pelo mesmo ramo `e_plataforma()`); `membros.papel` é NOT NULL, então recorte verdadeiro ⇒ piso não nulo, e o termo era redundante.
  Desativado, tirado e arquivado continuam lendo zero, agora pelo recorte vazio.
- **O que fica.** Os 24 pisos de CARGO (`e_admin()`, `pode_escrever()`) das policies de escrita e de `/admin` não mudam — a ficha
  F72B (`PLANO-MULTIEMPRESA.md` §7) é só o censo e as perguntas. `papel_atual()` não está em policy nenhuma de `public` nem de
  `storage` (a 6a de `catalogo_policies.sql` reprova a volta) e segue viva dentro de `e_admin()`/`pode_escrever()` e no app.
- **O que não foi criado, de propósito.** Nenhuma função nova, nenhuma recriada; `force row level security` segue proibido (R-ACC-228).

---

## 28. Emenda — Os pisos de cargo saem e o cargo sem empresa acaba (F72B — 10/12/2026)

**Status:** aceita e aplicada (migrations `0254`–`0257`, ADITIVAS, e `0258`, a contração): os lotes nos dois bancos em 10/12/2026 e a `0258` em produção no mesmo dia, às 18:26, depois do deploy da v1.85.0 e da janela — registrado no `RELATORIO-F72B.md`. Detalhe: `PLAN-F72B.md`; o apply e o rollback:
`RUNBOOK-BANCO.md`, Anexo F72B; a ficha: `PLANO-MULTIEMPRESA.md` §7 (F72B).

- **Decisão.** As 24 policies de escrita e de `/admin` que decidiam por um piso de cargo em conjunção com o conjunto da empresa
  (`(select public.e_admin())` ou `(select public.pode_escrever())` em AND com `empresa_id = any (array (select …))`) passam a decidir
  SÓ pelo conjunto do cargo: as 20 de admin por `empresas_de_admin()` e as 4 de escrita por `empresas_de_escrita()`. Em `pendencias_item
  admin reabre` ficam o conjunto, o par `unidades_de_escrita()` e o status. Nome, comando e papéis (`to authenticated`) não mudam;
  `alter policy` literal, em quatro lotes (`0254`–`0257`). As outras 38 das 62 policies (54 de `public` e 8 de `storage`) ficam byte a
  byte. É o passo que a §27 deixou anotado: os 24 pisos de CARGO "não mudam" na F72 e entram na F72B.
- **A contração.** Depois dos lotes nenhuma policy cita `papel_atual()`, `e_admin()` nem `pode_escrever()`, e a `0258` as dropa (sem
  `if exists`, sem `cascade`, `lock_timeout` de 2 s, `notify pgrst`): as funções de `public` passam de 146 para 143, as `security
  definer` de 92 para 89, e o gate `db:types:diff` de 133 para 130 funções. O cargo no banco passa a ser SÓ por empresa:
  `papel_na_empresa(uuid)`, `e_admin_na(uuid)`, `pode_escrever_na(uuid)`, `e_dev_na(uuid)` e os conjuntos `empresas_do_membro()`,
  `empresas_de_escrita()`, `empresas_de_admin()` e `unidades_de_escrita()` (com o ramo da plataforma). O espelho `eAdmin`/`podeEscrever` de
  `src/lib/auth/papeis.ts` fica: é do app, sobre o cargo da empresa do contexto da sessão (§24).
- **Por que pode.** O conjunto do cargo já só devolve empresa a quem tem membership ativa naquele cargo com o perfil vivo (ou à
  plataforma): o piso era a segunda cópia do mesmo filtro, como o da leitura na §27. Desativado, tirado, arquivado e o admin de OUTRA
  empresa continuam sem escrever na empresa que não é deles, agora pelo conjunto vazio; a prova de comportamento é a matriz
  `supabase/tests/cargo_por_conjunto.sql` (admin, operador, consulta, desativado, tirado, arquivado, admin de outra empresa e a
  plataforma × as 24) e o conta a conta `scripts/perf/conta-a-conta.mjs` (as 31 expressões das 24, com e sem o piso, divergência 0).
- **As travas.** `catalogo_policies.sql` 6a (nenhuma policy de `public` ou `storage` cita as quatro do cargo sem empresa), 6a-quinquies
  (as 24 na forma EXATA do conjunto) e 6b (as 3 tabelas de leitura por cargo não afrouxam); `catalogo_secdef.sql` 1c (as quatro não
  existem) e 1d (89 `security definer`); a trava de mesa `src/lib/validators/cargo-sem-empresa-f72b.test.ts` (migration depois da `0258`
  que EXECUTA `create`/`rename` de uma delas reprova; comentário não); quatro mutações F72B no injetor.
- **Ordem de produção.** Os lotes `0254`–`0257` vão a qualquer hora (só `alter policy`), um a um, com o conta a conta antes e depois de cada
  lote; a `0258` vai por último, depois do merge, do deploy, da prova estática (nenhum chamador das três no app, nos scripts e no banco)
  e da janela do `pg_stat_statements` com Δ = 0 chamadas. O rollback é `supabase/rollback/F72B-desfaz.sql` (recria as três e devolve o
  piso às 24 na ordem inversa dos lotes), o primeiro de todo roteiro de rollback.
- **O que não foi criado, de propósito.** Nenhuma função nova; `force row level security` segue proibido. Os comentários dentro do
  corpo de `guarda_acervo`, `membros_guarda_dev` e `profiles_guarda_dev` ainda citam `e_admin()`/`e_dev()` e só saem quando alguma fase
  recriar essas funções. A segunda empresa real em produção é a F73.
