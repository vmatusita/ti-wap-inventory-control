<!-- F69B — leitura de subagente (sonnet), 01/12/2026, só leitura do commit d4e8f8f1, sem banco. NÃO verificada linha a linha: o PLAN-F69B.md é o que vale; isto é o material de onde ele saiu. -->

# funcoes-gestao

## resumo
Medido só por leitura das migrations, em C:\Users\victor.matusita\ti-wap-f69b\supabase\migrations (222 arquivos, último 0223). Nenhuma das funções pedidas foi redefinida depois da 0189, 0219 ou 0220, e a 0193 já derrubou as assinaturas antigas. O que o F69B muda nesta área:

1. **Plataforma sem membership.** Só `e_plataforma()` (0154:53) e `papel_na_empresa()` (0185) a tratam. O resto da gestão de conta já é "por empresa", e a plataforma passa como `dev` via `papel_na_empresa`. Quando as 2 contas saírem de `membros`, elas deixam de ser alvo possível: `exigir_gestao_de` as recusa com P0002 "Usuário não encontrado." (0189:88-91), porque o teste de existência olha `membros` em qualquer empresa. Isso protege por acidente, com mensagem enganosa.

2. **`existe_outro_admin_ativo`.** Hoje conta `papel in ('dev','admin')`, com `coalesce(p_escopo, empresa_legada())` e `default null` (0189:51-67). Os 3 chamadores de produção passam sempre `p_empresa` (0189:154, 194, 288). Quem depende do default ou do NULL são testes e script (item dedicado abaixo). Remover o default exige DROP + CREATE: `create or replace` não tira default de parâmetro; a 0132:181-183 também usou drop + create.

3. **Cargo `dev`.** Hoje 4 pontos o aceitam ou o pedem:
   - `exigir_gestao_de` (0189:107-117), quando quem pede é dev da empresa ou a plataforma.
   - `vincular_conta` (0220:80), com a mesma condição.
   - `membros_guarda_dev` (0153:84-131), só fora da janela `estoque.gestao_usuarios`.
   - O enum, o `papelSchema` e o `Constants` de `database.ts`.

   O guarda de membros NÃO barra `dev` quando a janela está aberta, e as RPCs de gestão abrem a janela. Por isso a recusa nova precisa vir antes do `return` da janela, ou em CHECK.

4. **O que o F69B tem de fazer, em ordem de segurança.**
   - Recusar `dev` nas RPCs (`exigir_gestao_de`, `vincular_conta`, `definir_papel_usuario`).
   - Reescrever `existe_outro_admin_ativo` sem default legado, contando só `admin`.
   - Trocar as 3 condições `in ('dev','admin')` das RPCs por `= 'admin'`.
   - Trocar `e_plataforma()` para decidir só por `plataforma_admins` + perfil vivo.
   - Antes de apagar as 2 memberships dev: salvar os 6 vínculos em `backups_migration`, abrir a janela `estoque.gestao_usuarios` e delete em bloco `do`, como a 0153:150-157 fez para a cópia (a FK composta `operador_filiais_membro_fk` é `on delete cascade`, 0156). Sem a janela, `membros_guarda_dev` recusa o delete com 42501.
   - Só depois, adicionar o CHECK e o gatilho novos.

5. **Defeito silencioso a evitar.** `if cond and not existe_outro_admin_ativo(...) then raise` falha ABERTO se a função devolver NULL, e falha fechado se devolver false. Por isso o corpo novo tem de ser `p_escopo is not null and exists(...)`, que é sempre boolean. Não basta depender do NULL propagado por `m.empresa_id = null`. Com `exists` puro o resultado já é boolean, mas o `is not null` explícito deixa a intenção escrita e provável.

## itens

### existe_outro_admin_ativo(uuid, uuid default null) — a trava do último administrador
- onde: Corpo vigente: supabase/migrations/0189_gestao_de_contas_por_empresa.sql:51-67 (comment em :344). Histórico: 0132:183 (criação 2-arg), 0158:158 (corpo legado). Grants: 0132:222 revoga de public, anon, authenticated, service_role.
- hoje: Devolve `exists` de membership com empresa_id = coalesce(p_escopo, public.empresa_legada()), papel in ('dev','admin'), m.ativo, perfil p.excluido_em is null e profile_id <> p_excluindo. As contas dev CONTAM (decisão 12/11-3). p_escopo NULL = empresa legada (para os corpos antigos até a contração; a contração já rodou, 0193).

CHAMADORES (todos os que existem):
(a) Produção, SQL, todos com 2 argumentos e escopo = p_empresa: definir_papel_usuario 0189:~154 (rebaixar), definir_status_usuario 0189:~194 (desligar), apagar_usuario 0189:288. Nenhum depende do default.
(b) TS: nenhum chamador via rpc; está só em src/lib/types/database.ts:2051 (Args: { p_escopo?: string; p_excluindo: string }). A contagem do TS é paralela: idsDeAdminsAtivos src/lib/queries/admin.ts:90-107 (filtra papel in ['admin','dev']) e eAdminAtivo src/lib/validators/admin.ts:169 (eAdmin(papel) = dev+admin, usada nas linhas 205, 232, 262). Chamadas: actions/admin.ts:498 e actions/dev.ts:145.
(c) Testes/scripts que DEPENDEM do default ou do NULL (vão quebrar ou inverter): supabase/tests/cargo_dev.sql 1-arg em :593 (5d), :1195 (7e), :1276 (7h), :1299 (7i); NULL explícito em :1196 e :1318 (7f 'escopo nulo não recusa tudo', que inverte de propósito); 7g :1134-1154 afirma 1 função com 2 args; supabase/tests/cargo_equivalencia.sql 1-arg em :363, :389, :429 (o oráculo pg_temp em :111 também tem default); scripts/perf/conta-a-conta.mjs:354 (1-arg). Já passam escopo explícito, sem depender do default: isolamento_tenant.sql:1524/1527, identidade_por_empresa.sql:328. Citam a assinatura: scripts/db/mutacoes.mjs:549/1378/2688/3677, catalogo_secdef.sql:84, integridade_tenant.sql:580/621, migrations-f38.test.ts:740, cargo-em-membros.test.ts:289 (espera aridade 2).
- sem_membership: As 2 contas de plataforma não são admin nem dev de empresa nenhuma, então hoje deixariam de contar no denominador (a conta dev sai de membros). Mas o corpo ainda tem `empresa_legada()` e `papel in ('dev','admin')`; uma membership 'dev' residual continuaria contando. Com p_escopo NULL o coalesce volta à WAP em vez de recusar.
- proposta: DROP FUNCTION public.existe_outro_admin_ativo(uuid, uuid) + CREATE sem default: `create function ...(p_excluindo uuid, p_escopo uuid) returns boolean language sql stable security definer set search_path = '' as $$ select p_escopo is not null and exists (select 1 from public.membros m join public.profiles p on p.id = m.profile_id where m.empresa_id = p_escopo and m.papel = 'admin' and m.ativo and p.excluido_em is null and m.profile_id <> p_excluindo) $$;`. Resultado: nunca NULL, false com escopo NULL (a trava RECUSA, fail-closed); a plataforma não conta. Refazer `revoke all ... from public, anon, authenticated, service_role` e o `comment`. As 3 chamadas de produção seguem como estão (já passam p_empresa). Trocar no TS idsDeAdminsAtivos para `.eq('papel','admin')` e eAdminAtivo para `papel === 'admin' && ativo`. Reescrever 7e/7f/7g/7h/7i/5d em cargo_dev.sql e a grade 4/4b em cargo_equivalencia.sql, e a asserção da aridade em cargo-em-membros.test.ts. Atenção: o comentário de validators/admin.ts:127-140 diz que MSG_ULTIMO_ADMIN é 'inalcançável' porque o autor está sempre na lista de admins; com a plataforma como autor (fora da lista) o ramo passa a ser alcançável. Rever esse comentário e o teste 'o caso REAL da action'. Mensagem do banco: 'Este é o último administrador ativo do sistema. Promova outra pessoa antes de rebaixar/desativar/apagar este acesso.' (42501); vale trocar 'do sistema' por 'da empresa'. O app a casa pelo trecho 'último administrador ativo' (erros-do-banco.ts:189), então mantenha esse trecho.
- prova: Roteiro novo (ex.: supabase/tests/plataforma_sem_membership.sql): (1) escopo NULL -> false e as 3 RPCs recusam (não é NULL); (2) empresa com 1 admin + 1 dev-membership forjada em fixture -> false (dev não conta); (3) empresa com 2 admins -> true; (4) empresa B com admin e A sem -> escopo isolado; (5) admin desativado ou perfil arquivado não conta; (6) p_excluindo NULL -> false; (7) `select count(*) from pg_proc where proname='existe_outro_admin_ativo'` = 1 com pronargs 2 e pg_get_function_arguments sem 'DEFAULT'. Mutação no injetor (mutacoes.mjs:1378, 2688 e 3677) já aponta a assinatura (uuid, uuid): conferir que reprova se trocarem `= 'admin'` por `in ('dev','admin')`. conta-a-conta.mjs: o oráculo por conta passa a 2 args.

### exigir_gestao_de(uuid, uuid, papel_usuario) — guarda comum das RPCs de conta
- onde: 0189:70-117 (fechada nos 4 papéis, 0189:~362). Aux.: mesmo_escopo_de_gestao(uuid, uuid) 0189:38-48.
- hoje: Ordem das recusas (todas 42501, exceto o P0002):
1. sem sessão: 'Operador não autenticado.'
2. empresa NULL: 'Informe a empresa da operação.'
3. alvo = auth.uid(): 'Você não pode fazer isso com o seu próprio acesso. Peça a outro administrador.' (vale para dev e plataforma)
4. alvo sem NENHUMA membership: P0002 'Usuário não encontrado.'
5. alvo de outra empresa: 'Este usuário não pertence a esta empresa.' (mesmo_escopo_de_gestao lê `membros`)
6. v_toca_dev = alvo dev OU p_papel_pedido = 'dev': exige e_dev_na(p_empresa), senão 'Só um desenvolvedor pode gerir o cargo Desenvolvedor.'
7. senão exige e_admin_na(p_empresa): 'Esta ação é restrita a administradores.'
A regra 'a plataforma age como dev em toda empresa' vem de papel_na_empresa (0185:52-72), que devolve 'dev' se e_plataforma() e a empresa existe.
- sem_membership: Conta de plataforma como ALVO: sem membership em empresa nenhuma, cai no passo 4 com P0002 'Usuário não encontrado.' (e, se virasse membro de uma só, no passo 5). Não pode ser alvo, mas pela mensagem errada. Conta de plataforma como AUTOR: continua passando (e_admin_na/e_dev_na via papel_na_empresa), independente de membership. Autoproteção do passo 3 continua valendo para a plataforma porque compara só com auth.uid().
- proposta: (a) Antes do passo 4, acrescentar `if exists (select 1 from public.plataforma_admins pa where pa.profile_id = p_alvo) then raise exception 'Esta conta é da plataforma e não pode ser gerida por uma empresa.' using errcode='42501'; end if;` (frase nova; o passo 3 do autoacesso vem antes, mantendo 'ninguém age sobre o próprio acesso, nem a plataforma'). (b) Passo 6: se p_papel_pedido = 'dev' recusar SEM exceção para a plataforma: 'O cargo Desenvolvedor não se concede por empresa: só a plataforma o tem.' (42501). O ramo v_papel_alvo = 'dev' e o e_dev_na deixam de ser necessários. (c) Esta função passa por `create or replace` (mesma assinatura, mesmos grants). Cuidado: ela é chamada por definir_situacao_na_empresa e conferir_troca_de_email (0220:159, 182) e por todas as RPCs de 0189, então a mudança vale em cadeia.
- prova: Roteiro: plataforma-alvo por admin da empresa A -> 42501 com a frase nova (hoje P0002); plataforma-alvo pela outra conta de plataforma -> mesma recusa; plataforma-autora sobre si mesma -> 42501 'próprio acesso'; p_papel_pedido='dev' pela plataforma -> 42501; admin de A sobre operador de A -> passa. Mutação nova no injetor: remover a checagem de plataforma deve reprovar o roteiro.

### definir_papel_usuario(uuid, uuid, papel_usuario)
- onde: 0189:126-163
- hoje: Chama exigir_gestao_de(p_empresa, p_alvo, p_papel). Lê a membership do alvo NA empresa (perfil vivo); se não houver -> P0002 'Usuário não encontrado (ou já apagado).'; mesmo cargo -> return silencioso. Trava do último admin: `v_antes in ('dev','admin') and v_ativo and p_papel not in ('dev','admin') and not existe_outro_admin_ativo(p_alvo, p_empresa)` -> 42501 'Este é o último administrador ativo do sistema. Promova outra pessoa antes de rebaixar este acesso.' Abre a janela estoque.gestao_usuarios, faz update de membros.papel, fecha.
- sem_membership: Alvo plataforma é barrado antes pelo exigir_gestao_de. Como autora, a plataforma pode PROMOVER alguém a dev hoje (e_dev_na) — hoje pelo UPDATE com janela aberta; é o caminho que o F69B tem de fechar.
- proposta: `v_antes in ('dev','admin')` vira `v_antes = 'admin'`; `p_papel not in ('dev','admin')` vira `p_papel <> 'admin'`. Recusa explícita no topo: `if p_papel = 'dev' then raise ... 42501` (a guarda comum já o fará se for editada). Sem outras mudanças. A janela continua aberta só dentro da RPC.
- prova: Roteiro: promover a 'dev' (por admin e pela plataforma) -> 42501; rebaixar o único admin da empresa -> 42501 'último administrador'; rebaixar um de dois admins -> passa; rebaixar um admin de B pela empresa A -> 42501 'não pertence a esta empresa'.

### definir_status_usuario(uuid, uuid, boolean)
- onde: 0189:166-203
- hoje: exigir_gestao_de(..., null); lê papel e ativo da membership da empresa; trava: `not p_ativo and v_papel in ('dev','admin') and not existe_outro_admin_ativo(p_alvo, p_empresa)` -> 42501 'Este é o último administrador ativo do sistema. Promova outra pessoa antes de desativar este acesso.'
- sem_membership: Alvo plataforma recusado antes. Efeito colateral para o F69B: a plataforma deixa de ter 'ativo' por empresa, então definir_status_usuario não consegue DESATIVAR uma conta de plataforma (o único jeito é excluido_em/ban/apagar a linha de plataforma_admins); e_plataforma() não leria `membros.ativo`.
- proposta: `v_papel in ('dev','admin')` vira `v_papel = 'admin'`. Nada mais.
- prova: Roteiro: desativar o único admin -> 42501; desativar um de dois -> passa; reativar -> passa; desativar alvo plataforma -> 42501 pela guarda; e_plataforma() de conta arquivada (profiles.excluido_em) -> false.

### definir_vinculos_usuario(uuid, uuid, smallint[])
- onde: 0189:206-251
- hoje: exigir_gestao_de(..., null); filial de outra empresa -> 42501 'Esta filial pertence a outra empresa.' antes de apagar; apaga e reinsere operador_filiais da membership. Não conhece 'dev'.
- sem_membership: Alvo plataforma recusado pela guarda; sem membership não haveria o que vincular (o gatilho operador_filiais_deriva_membership também recusa).
- proposta: Não muda.
- prova: Coberto pelo roteiro da guarda (alvo plataforma) e por operador_filiais_deriva_membership (item abaixo).

### definir_situacao_na_empresa(uuid, uuid, boolean)
- onde: 0220:154-176
- hoje: 22023 'Informe se o acesso fica ativo ou desativado.' se NULL; exigir_gestao_de; advisory lock por conta (`hashtext('conta_vinculos')`); lê 'tinha' (qualquer membership ativa, perfil vivo); chama definir_status_usuario; lê 'tem'. Devolve (tinha_vinculo_ativo, tem_vinculo_ativo) para o app banir/desbanir no Auth. Herda a trava do último admin.
- sem_membership: Alvo plataforma recusado pela guarda; o ban por conta não se aplica (a plataforma nunca terá 'vínculo ativo').
- proposta: Não muda o corpo; muda por herança (guarda e definir_status_usuario).
- prova: Roteiro de gestão: o par (tinha, tem) idêntico para contas de empresa; alvo plataforma -> 42501 (frase nova).

### vincular_conta(uuid, uuid, papel_usuario, smallint[])
- onde: 0220:49-152
- hoje: Guardas: sem sessão (42501 'Operador não autenticado.'); empresa inexistente (42501 'Informe a empresa da operação.'); `e_admin_na(p_empresa)` ('Esta ação é restrita a administradores da empresa.'); alvo NULL ou = quem chama (42501 'Você não pode fazer isso com o seu próprio acesso. Peça a outro administrador.'); papel NULL (22023 'Informe o cargo.'); `p_papel='dev' and not e_dev_na(p_empresa)` -> 42501 'Só um desenvolvedor pode gerir o cargo Desenvolvedor.' (a plataforma PASSA e pode conceder dev: `insert into membros ... p_papel` com a janela aberta em :140-142). Alvo plataforma (0220:98): `exists plataforma_admins ... and not e_plataforma()` -> 42501 'Esta conta é da plataforma: só a plataforma pode vinculá-la a uma empresa.' (ou seja, a plataforma PODE vincular outra conta de plataforma). Outras: 22023 domínio, 42501 filiais, 23505 'Esta pessoa já tem acesso a esta empresa...', P0002 'Conta não encontrada.' / 'Usuário não encontrado (ou já apagado).'
- sem_membership: Hoje é o ÚNICO caminho que cria membership para conta de plataforma, e só a plataforma o usa. Depois do F69B isso criaria o membro dev/admin que o desenho proíbe.
- proposta: (a) Trocar a recusa da linha 98 por incondicional: `if exists (select 1 from public.plataforma_admins pa where pa.profile_id = p_alvo) then raise exception 'Esta conta é da plataforma e não pode ser vinculada a uma empresa.' using errcode='42501'` (sem o `and not e_plataforma()`). (b) Recusar `p_papel = 'dev'` antes do `e_dev_na`: 'O cargo Desenvolvedor não se concede por empresa: só a plataforma o tem.' (42501). (c) O branch da 'membership do gatilho' (:121-131) morre sozinho; a 0223 já fez handle_new_user criar só o perfil, então pode ser removido numa limpeza posterior. (d) Como o insert abre a janela, o gatilho de membros (item abaixo) tem de recusar a plataforma e o dev independentemente da janela.
- prova: Roteiro: (1) admin de A vincula conta de plataforma -> 42501; (2) a própria plataforma vincula conta de plataforma -> 42501; (3) p_papel='dev' por admin e pela plataforma -> 42501; (4) vincular conta normal -> passa e devolve (tinha, tem, outra); (5) tentativa de INSERT direto em membros com a profile_id de plataforma, janela on ou off -> 42501 do gatilho.

### conta_por_email(uuid, text)
- onde: 0219:50-101
- hoje: Guarda `e_admin_na(p_empresa)` -> 42501 'Esta ação é restrita a administradores da empresa.'; e-mail vazio -> 22023 'Informe um e-mail válido.'; duas contas com o mesmo e-mail -> P0001 'Há mais de uma conta com este e-mail. Fale com a plataforma.' Devolve `alvo_plataforma` = exists plataforma_admins (0219:97) e `sou_plataforma` = e_plataforma(). `tem_outra_empresa` = existe membership em outra empresa (só o booleano).
- sem_membership: Já trata a plataforma por plataforma_admins, não por membros. Depois do F69B continua correta: `alvo_plataforma = true`, `membro_aqui = false`, `tem_outra_empresa = false`.
- proposta: Não muda. O app (src/lib/auth/convite.ts) deve recusar convidar quando alvo_plataforma = true em qualquer cargo (hoje a plataforma é aceita pelo lado do app via sou_plataforma).
- prova: Roteiro: busca de e-mail da plataforma por admin da empresa -> alvo_plataforma=true, membro_aqui=false; teste TS de convite recusa.

### contas_da_empresa(uuid)
- onde: 0219:103-120
- hoje: Guarda e_admin_na(p_empresa) (42501); devolve id, e-mail, último acesso, banido, ativo_em_outra_empresa dos MEMBROS (membros m where m.empresa_id = p_empresa e perfil vivo).
- sem_membership: A plataforma sai da lista de usuários da WAP, que é o comportamento desejado.
- proposta: Não muda.
- prova: Contagem antes/depois: lista de usuários da WAP perde exatamente as 2 contas dev (17 perfis, 2 de plataforma; confirmar o número no banco: não verificável aqui).

### apagar_usuario(uuid, uuid)
- onde: 0189:253-309
- hoje: exigir_gestao_de(..., null); `not e_dev_na(p_empresa)` -> 42501 'Só um desenvolvedor pode apagar uma conta de usuário.'; conta também de outra empresa e quem chama não é plataforma -> 42501 'Esta conta também pertence a outra empresa: só a plataforma pode agir sobre ela.' (0189:~275-279, a regra 'conta de outra empresa, só a plataforma' da F67); trava do último admin `v_papel in ('dev','admin')` + existe_outro_admin_ativo(p_alvo, p_empresa); arquiva (profiles.excluido_em) e desativa TODAS as memberships; apaga todos os vínculos do usuário.
- sem_membership: Plataforma como autora: ainda passa em e_dev_na. Plataforma como alvo: recusada antes (P0002 hoje). Para as empresas, quem apaga conta passa a ser só a plataforma, pois dev por empresa deixa de existir (e_dev_na(p_empresa) só é true pela plataforma depois do F69B).
- proposta: `v_papel in ('dev','admin')` vira `v_papel = 'admin'`. Registrar que a mensagem 'Só um desenvolvedor...' passa a significar 'a plataforma' (mapeada em erros.ts:249-251; manter o trecho 'só um desenvolvedor' para não quebrar o app).
- prova: Roteiro: admin de A apagando operador de A -> 42501 (não é dev); a plataforma apagando operador de A -> ok; conta de A e B apagada por quem não é plataforma -> 42501 'também pertence a outra empresa'; plataforma apagando plataforma -> 42501.

### encerrar_sessoes_usuario(uuid, uuid)
- onde: 0189:311-342
- hoje: exigir_gestao_de; `not e_dev_na(p_empresa)` -> 42501 'Só um desenvolvedor pode encerrar as sessões de um usuário.'; conta de outra empresa só a plataforma (mesma frase de apagar_usuario). `delete from auth.sessions where user_id = p_alvo`; devolve a contagem.
- sem_membership: Mesma situação de apagar_usuario. Sem a plataforma como alvo possível, a plataforma não consegue ser deslogada pelo painel de empresa.
- proposta: Não muda o corpo; efeito por herança da guarda e de e_plataforma.
- prova: Roteiro: admin de A -> 42501; plataforma -> ok; alvo de A e B por não-plataforma -> 42501.

### conferir_troca_de_email(uuid, uuid, text)
- onde: 0220:178-197
- hoje: exigir_gestao_de(..., null); `not e_dev_na(p_empresa)` -> 42501 'Só um desenvolvedor pode trocar o e-mail de uma conta.'; conta de outra empresa só a plataforma (42501 mesma frase); domínio novo não aceito -> 22023 'O e-mail novo precisa ser de um domínio aceito por esta empresa.'; e-mail em uso por outro -> 23505 'Já existe uma conta com esse e-mail.'
- sem_membership: Mesmo padrão. A troca de e-mail da própria conta de plataforma não passa por aqui (autoproteção).
- proposta: Não muda.
- prova: Roteiro de gestão: mesmo padrão dos outros.

### membros_guarda_dev (gatilho BEFORE INSERT/UPDATE/DELETE em membros)
- onde: supabase/migrations/0153_membros.sql:84-131 (função), :138-140 (trigger), comment em :133. Nunca recriado.
- hoje: `security definer set search_path=''`. Se a janela estoque.gestao_usuarios = 'on' (só as RPCs), retorna NEW/OLD sem checar nada (:91-96). Fora da janela: DELETE de membership dev -> 42501 'Só um desenvolvedor pode apagar a membership de um desenvolvedor.'; INSERT com papel dev -> 42501 'Só um desenvolvedor pode conceder o cargo Desenvolvedor.'; UPDATE de membership dev mudando papel/ativo/empresa_id/profile_id -> 42501 'Este usuário é um desenvolvedor: só outro desenvolvedor pode alterar o cargo, desativar ou apagar esta conta.'; UPDATE para papel dev -> 'Só um desenvolvedor pode conceder o cargo Desenvolvedor.'. Não olha plataforma_admins. Nada impede a janela de gravar dev ou de criar membership para conta de plataforma.
- sem_membership: Depois que as 2 memberships saírem, o gatilho passa a proteger linhas que não existem e deixa de proteger a plataforma (que está em plataforma_admins). Qualquer INSERT via RPC com janela aberta (vincular_conta) cria membership para ela; service role fora da janela também (o INSERT só recusa 'dev').
- proposta: Reescrever com create or replace (mesma assinatura): ANTES do `if v_oficial`, nos INSERT e UPDATE de profile_id: `if exists (select 1 from public.plataforma_admins pa where pa.profile_id = new.profile_id) then raise exception 'Esta conta é da plataforma: não pode ser membro de uma empresa.' using errcode='42501'`; e `if new.papel = 'dev' then raise exception 'O cargo Desenvolvedor não existe em empresa: só a plataforma o tem.' using errcode='42501'` também antes da janela. O DELETE de membership dev some (não existe mais). A parte UPDATE de dev some. Manter a janela só para os demais caminhos. Comparação com o CHECK: `alter table public.membros add constraint membros_sem_dev check (papel <> 'dev')` é mais simples e vale mesmo para service role/janela, mas só cobre o cargo; a regra 'conta de plataforma não é membro' envolve outra tabela e precisa de gatilho (CHECK não consulta outra tabela). Recomendação: CHECK para `dev` + gatilho para a plataforma (e um gatilho simétrico em plataforma_admins que recuse inserir quem tem membership, para não reabrir pelo outro lado). Rollback (F69B-desfaz) deve derrubar o CHECK antes de devolver as memberships dev, e reabrir a janela para o insert.
- prova: Roteiro novo: INSERT em membros com a profile_id da plataforma -> 42501 com janela off e on; INSERT com papel 'dev' -> 42501/23514 com janela on; UPDATE papel -> 'dev' -> idem; service role não escapa (testes de gatilho rodam como dono); inserir em plataforma_admins quem tem membership -> 42501. O injetor de mutações recebe uma mutação que remove a checagem. Atualizar supabase/tests/cargo_dev.sql (a maior parte dos testes de 'dev em membros' deixa de valer) e catalogo_secdef.sql.

### profiles_guarda_dev (gatilho BEFORE INSERT/UPDATE/DELETE em profiles)
- onde: supabase/migrations/0158_cargo_em_membros.sql:448-516 (vigente); trigger em 0073:225. Comment em :518.
- hoje: `security definer set search_path=public`. Janela on: UPDATE de papel/ativo sem a marca estoque.cargo_congelado -> 55000 'O cargo e o status moram em membros desde a F62: esta alteração chegou pela versão antiga do sistema e NÃO foi gravada. Atualize a página e refaça.'; senão passa. INSERT com papel='dev' -> 42501 'Só um desenvolvedor pode conceder o cargo Desenvolvedor.' DELETE de dev -> 42501 'Só um desenvolvedor pode apagar o perfil de um desenvolvedor.' UPDATE de dev (papel/ativo/excluido_em) -> 42501 'Este usuário é um desenvolvedor: só outro desenvolvedor pode alterar o cargo, desativar ou apagar esta conta.' O 'é dev' = `old.papel = 'dev'` (coluna congelada) OU existe membership dev (:477-479).
- sem_membership: Sem a membership dev, a proteção do perfil da plataforma só sobrevive se profiles.papel (congelado, não verificável sem banco) ainda for 'dev' para as 2 contas. Se não for, deixa de proteger excluido_em e o DELETE da linha delas, e quem tiver a janela aberta (apagar_usuario) poderia arquivar... mas o alvo já é barrado antes. A coluna congelada ainda existe (nenhuma migration a dropou: grep 'drop column' só aparece em comentários de rollback).
- proposta: Trocar o 'é dev' por `exists (select 1 from public.plataforma_admins pa where pa.profile_id = old.id)` (e manter `old.papel = 'dev'` como cinto), de forma que DELETE do perfil e mudança de excluido_em/papel/ativo sejam recusados para contas de plataforma fora do caminho oficial. A mensagem pode virar 'Esta conta é da plataforma: só a plataforma pode alterá-la.'. Atenção: as regras de INSERT com papel dev e 'conceder dev' ficam como estão (a coluna é só de reversão). O erro 55000 e a janela continuam. Quem arquiva a conta de plataforma passa a ser a própria plataforma, por caminho próprio (não existe hoje; decidir antes do apply).
- prova: Roteiro: DELETE de profile da plataforma como dono -> 42501; UPDATE excluido_em de profile da plataforma sem janela -> 42501; com a conta dev removida de membros mas presente em plataforma_admins, a recusa continua; profile comum continua editável (primeiro_nome pela policy 'atualiza proprio perfil').

### operador_filiais_deriva_membership (gatilho BEFORE INSERT/UPDATE em operador_filiais)
- onde: 0156_vinculo_por_membership.sql:102-136 (função), :143-145 (trigger). FKs compostas em :88-93: operador_filiais_membro_fk (empresa_id, membro_id) -> membros(empresa_id, id) ON DELETE CASCADE; operador_filiais_filial_da_empresa_fk.
- hoje: Preenche empresa_id (da filial), membro_id (da membership da pessoa naquela empresa) e usuario_id. Sem membership -> 23503 'Esta pessoa não é membro da empresa desta filial — o vínculo de escrita é da membership.'; usuario_id divergente do dono da membership -> 23503 'O vínculo aponta para uma pessoa diferente da dona da membership.'
- sem_membership: Já recusa vínculo de quem não é membro, então conta de plataforma não consegue receber vínculo de filial depois que sair de membros. A FK `on delete cascade` significa que deletar as 2 memberships APAGA os 6 vínculos, o que é o desejado, mas só depois do backup em backups_migration (F63).
- proposta: Não muda. O apply do F69B precisa: (1) salvar os 6 vínculos; (2) abrir a janela (`set_config('estoque.gestao_usuarios','on',true)` num bloco `do`) porque o DELETE de membership dev é recusado pelo gatilho fora da janela.
- prova: Contagem: vínculos de produção 25 -> 19 (6 saem); roteiro: INSERT de vínculo para conta de plataforma -> 23503.

### handle_new_user (gatilho em auth.users) — formas da 0222 e da 0223
- onde: 0222_handle_new_user_le_dominios.sql:23-47 e 0223_contracao_handle_new_user.sql:20-39 (vigente: 0223). Antes: 0153:175-205.
- hoje: 0222: domínio pela tabela empresa_dominios (via email_casa_dominio) com mensagem 'Login restrito aos domínios de e-mail aceitos por uma empresa do sistema.' (sem SQLSTATE explícito: P0001); insere profiles e AINDA `insert into public.membros (empresa_id, profile_id) values (public.empresa_legada(), new.id)`. 0223 (vigente): mesma coisa SEM o insert de membros. Nenhuma das duas cita 'dev'.
- sem_membership: Na forma vigente (0223) já não cria membership, nem para plataforma: o vínculo é do convite (vincular_conta). Sem `empresa_legada()` no corpo, não conta na lista das 7 funções de observabilidade nem na catraca.
- proposta: Não muda. Garantir no ledger que 0223 está aplicada em produção e ensaio antes do F69B (a ficha F69B depende da contração aplicada). Se a 0222 ainda fosse a vigente em algum banco, o apply do F69B teria de esperar.
- prova: `select prosrc from pg_proc where proname='handle_new_user'` sem 'membros' e sem 'empresa_legada' (md5 igual ao do CI); roteiro dominios_login.sql D0 já existe.

### exigir_dev_para_destruir(uuid, text)
- onde: 0190_destrutivas_por_empresa.sql:58-85 (a antiga de 1 arg caiu na 0193:52).
- hoje: Sem sessão -> 42501 'Operador não autenticado.'; empresa NULL -> 42501 'Informe a empresa da operação.'; `not e_dev_na(p_empresa)` -> 42501 'Esta operação é restrita ao cargo Desenvolvedor.'; justificativa < 10 caracteres -> 22023 'A justificativa é obrigatória e precisa ter pelo menos 10 caracteres.' Chamada por previa_reset, reset_*, apagar de backups etc. (0190:124, 223, 412, 812, 937, 1014, 1159, 1245; 0195:249, 439; 0199:228, 417).
- sem_membership: Hoje só passa quem é membro dev da empresa OU a plataforma (e_dev_na usa papel_na_empresa). Depois que o dev some das empresas, passa só a plataforma, porque e_dev_na = papel_na_empresa = 'dev' só via e_plataforma(). Isso é o 'dev sou só eu' (13/11-1).
- proposta: Não muda. Trocar a frase para 'Esta operação é restrita à plataforma.' é opcional; se trocar, adicionar o trecho ao mapa de erros (erros-do-banco.ts:187 restritaAoDesenvolvedor).
- prova: Roteiro: plataforma em empresa A e B (sem membership) -> passa; admin de A -> 42501; contagem de callers inalterada.

### registrar_limpeza_termos_sem_linha(uuid, text, text, text)
- onde: 0204_escrita_empresa_registros.sql:90-147 (a de 3 args caiu na 0206:36).
- hoje: Sem sessão -> 42501; empresa NULL -> 42501 'Informe a empresa da operação.'; `not e_plataforma()` -> 42501 'Limpar arquivos de termo sem registro é restrito à plataforma.' (a ÚNICA do grupo que decide só por e_plataforma e não por empresa); 22023 'A justificativa é obrigatória...'; 22023 'A pasta da cópia dos arquivos de termo está fora da forma. Nada foi registrado.'
- sem_membership: Muda de resultado com e_plataforma(): hoje exige membership ativa na empresa legada; depois, só plataforma_admins + perfil vivo.
- proposta: Não muda o corpo; muda o resultado quando e_plataforma() mudar. Incluir no roteiro.
- prova: Roteiro: antes e depois de remover a membership, e_plataforma() = true e a função continua aceitando.

### e_plataforma() e papel_na_empresa() (as fontes da plataforma)
- onde: e_plataforma: 0154_plataforma_admins.sql:53-71 (grant a authenticated em :77). papel_na_empresa: 0185:52-72 (ramo `when public.e_plataforma() and exists (empresas)` -> 'dev'). e_admin_na/e_dev_na/pode_escrever_na derivam dela (0185:74-100).
- hoje: e_plataforma(): linha em plataforma_admins AND perfil p.excluido_em is null AND join em membros com `m.empresa_id = public.empresa_legada()` AND m.ativo (0154:60-68).
- sem_membership: Sem a membership na legada, e_plataforma() devolve false e papel_na_empresa deixa de dar 'dev', ou seja a plataforma perde TODA empresa. É o risco 'o Johnny fica fora do sistema' da ficha.
- proposta: create or replace e_plataforma(): `select exists (select 1 from public.plataforma_admins pa join public.profiles p on p.id = pa.profile_id where pa.profile_id = (select auth.uid()) and p.excluido_em is null)`, mesmos search_path/grants/sem parâmetro. Tem de ser aplicada ANTES de remover as memberships e provada em conta real (expandir/contrair). O corpo novo não cita empresa_legada().
- prova: Conta a conta antes/depois: e_plataforma() = true para as 2 contas e false para as demais; pg_proc.prosrc sem 'empresa_legada' nem 'membros'; sem sessão -> false; conta arquivada -> false.

### Regra 'conta de outra empresa, só a plataforma' (F67)
- onde: Vive em SQL em 3 lugares: apagar_usuario 0189:~275-279, encerrar_sessoes_usuario 0189:~325-329 e conferir_troca_de_email 0220:186-189, todos com `exists (select 1 from membros m where m.profile_id = p_alvo and m.empresa_id <> p_empresa) and not e_plataforma()` e a frase 'Esta conta também pertence a outra empresa: só a plataforma pode agir sobre ela.' (42501). O app a traduz em src/lib/actions/erros.ts:386-388 (MSG_SQL.contaDeOutraEmpresa).
- hoje: Vale para as 3 ações que atingem a CONTA inteira. Variante: vincular_conta recusa conta de plataforma por não-plataforma (0220:98).
- sem_membership: Inalterada: independe de membership da plataforma (usa plataforma_admins via e_plataforma). Muda só porque e_plataforma() muda.
- proposta: Não muda; vincular_conta passa a recusar a conta de plataforma também para a plataforma.
- prova: Roteiro de conta compartilhada A+B: admin de A -> 42501; plataforma -> ok.

### Outros chamadores de e_admin_na: senha_acesso_criar/conferir/definir_status, senhas_acesso_da_empresa, importar_ativos_substituir, apagar_ativos_conflito_filiais
- onde: senha_acesso_criar 0211:30 (guarda :48); senha_acesso_conferir 0211:85 (guarda :96); senha_acesso_definir_status 0211:113 (guarda :127); senhas_acesso_da_empresa 0219:125 (guarda :133); importar_ativos_substituir(uuid, jsonb, text, jsonb, jsonb) 0190:1329 (guarda :1371); apagar_ativos_conflito_filiais(uuid, uuid[], text, text, text) vigente 0199:508 (guarda :550, antes 0191:190).
- hoje: Todas fazem `if not e_admin_na(p_empresa)` e recusam com 42501: 'Só o administrador da empresa gerencia as senhas de acesso dela.' (as 4 de senha), 'Apenas administradores podem executar o import de startup.' (import), 'Apenas administradores podem resolver conflitos entre filiais.' (conflitos). Nenhuma cita 'dev' nem membros. A plataforma passa por papel_na_empresa('dev'). apagar_ativos_conflito_filiais ainda tem `hashtext(public.empresa_legada()::text)` no advisory lock em 0191:509 na forma antiga, mas a vigente é a de 0199:508; conferir se o corpo vigente ainda cita empresa_legada() (fora do escopo, é da catraca da ficha).
- sem_membership: Continuam funcionando para a plataforma por e_admin_na -> papel_na_empresa -> e_plataforma(); dependem só de e_plataforma() ser corrigida. Não precisam de mudança.
- proposta: Não mudam. Entram no roteiro 'plataforma sem membership' como amostra (uma por tipo: senha, import, conflitos).
- prova: Roteiro: plataforma sem membership executa senha_acesso_criar/senhas_acesso_da_empresa em A e em B; admin de A em B -> 42501.

## numeros
- Migrations no diretório (último arquivo): 222 arquivos; último 0223_contracao_handle_new_user.sql
- Chamadores de produção (SQL) de existe_outro_admin_ativo: 3 (definir_papel_usuario, definir_status_usuario, apagar_usuario), todos 2 argumentos, escopo = p_empresa; 0189:154, :194, :288
- Chamadores de existe_outro_admin_ativo via TS rpc: 0 (a função é fechada para authenticated; só aparece em database.ts:2051)
- Chamadores/asserções de teste e script que dependem do default ou do NULL: cargo_dev.sql 1-arg: :593, :1195, :1276, :1299 (4); NULL explícito: :1196 e :1318 (2); 7g :1134-1154; cargo_equivalencia.sql 1-arg: :363, :389, :429 (3); conta-a-conta.mjs:354 (1)
- Definições vigentes de conta com p_empresa (0189): 7 funções: mesmo_escopo_de_gestao, exigir_gestao_de, definir_papel_usuario, definir_status_usuario, definir_vinculos_usuario, apagar_usuario, encerrar_sessoes_usuario, mais o corpo novo de existe_outro_admin_ativo
- Funções com e_plataforma() no corpo (migrations): 6 consumidores: papel_na_empresa (0185), apagar_usuario e encerrar_sessoes_usuario (0189), registrar_limpeza_termos_sem_linha (0204:108), conta_por_email (0219:81,100), vincular_conta e conferir_troca_de_email (0220:98, :187); mais a própria e_plataforma (0154)
- Pontos que aceitam o cargo 'dev' hoje: exigir_gestao_de (:107-117, aceita e_dev_na), vincular_conta (:80, aceita e_dev_na e insere com a janela), membros_guarda_dev só fora da janela (0153:91-125), profiles_guarda_dev (0158:448-516); enum papel_usuario com 'dev'
- SQLSTATE usados no grupo: 42501 (todas as recusas de cargo/empresa/autoacesso/plataforma/último admin), P0002 (usuário/conta não encontrado), 22023 (e-mail inválido, domínio, justificativa, cargo/ativo nulo), 23505 (membership já existe / e-mail em uso), 23503 (vínculo sem membership), P0001 (duas contas com o mesmo e-mail e a mensagem do handle_new_user), 55000 (profiles_guarda_dev com a RPC antiga em voo)
- Frases pt-BR reutilizáveis (já mapeadas no app): 'Você não pode fazer isso com o seu próprio acesso. Peça a outro administrador.' (proprioAcesso); 'Este é o último administrador ativo do sistema...' (ultimoAdministrador); 'Só um desenvolvedor pode gerir/conceder o cargo Desenvolvedor.' (soUmDesenvolvedor); 'Esta conta também pertence a outra empresa: só a plataforma pode agir sobre ela.' (contaDeOutraEmpresa); 'Esta conta é da plataforma: só a plataforma pode vinculá-la a uma empresa.' (0220:98); 'Este usuário não pertence a esta empresa.' (usuarioDeOutraEmpresa); 'Informe a empresa da operação.' (empresaNaoInformada); 'Esta operação é restrita ao cargo Desenvolvedor.' (restritaAoDesenvolvedor)
- Contas e vínculos da plataforma (números da ficha, não medidos por mim): plataforma_admins = 2 (produção), 0 (ensaio); 6 vínculos de filial das 2 contas entre os 25 de produção (PLANO-MULTIEMPRESA.md §F69B, :1816-1880)

## arquivos_a_mudar
- supabase/migrations/02NN_plataforma_fora_de_membros.sql (nova, F69B): Corpos novos: e_plataforma (sem membros/empresa_legada); existe_outro_admin_ativo (DROP+CREATE sem default, só 'admin', falha fechado); exigir_gestao_de, definir_papel_usuario, definir_status_usuario, apagar_usuario, vincular_conta (recusa 'dev' e conta de plataforma); membros_guarda_dev e profiles_guarda_dev; CHECK membros_sem_dev + gatilho de plataforma em membros e em plataforma_admins; backup dos 6 vínculos; delete das 2 memberships com a janela aberta; papel_atual, as 4 funções de conjunto e perfis_de_colegas ganham o ramo da plataforma (fora desta tarefa). Rodar `npm run db:lock` no mesmo commit.
- supabase/rollback/F69B-desfaz.sql (nova): Derrubar o CHECK e os gatilhos novos, devolver os corpos da 0189/0220/0154/0153/0158 e recriar as 2 memberships dev e os 6 vínculos a partir de backups_migration; roda antes do F69-desfaz.sql. Lembrar que existe_outro_admin_ativo de volta precisa DROP+CREATE com default (create or replace não recoloca default sozinho? recoloca, mas a assinatura difere do estado sem default: usar drop+create).
- src/lib/queries/admin.ts:90-107: idsDeAdminsAtivos: `.in('papel', ['admin','dev'])` vira `.eq('papel','admin')`; atualizar o comentário que cita 'as contas dev CONTAM... a forma muda na F69B'.
- src/lib/validators/admin.ts:127-176, 205, 232, 262: eAdminAtivo passa de eAdmin(papel) para `papel === 'admin'`; rever o comentário que diz que MSG_ULTIMO_ADMIN é inalcançável (a plataforma, autora fora da lista, o torna alcançável) e o teste 'o caso REAL da action' em admin.test.ts.
- src/lib/auth/papeis.ts, src/lib/validators/admin.ts (papelSchema), formulários de convite/edição: Retirar 'dev' das opções de cargo concedíveis por empresa; manter o tipo PapelUsuario (o enum não perde o valor). MSG_SO_DEV_GERE_DEV e tocaDev passam a refletir 'só a plataforma'.
- src/lib/actions/erros.ts:249-275 e src/lib/supabase/erros-do-banco.ts:183-190: Acrescentar as frases novas (conta de plataforma não gerida por empresa; cargo dev não concedível por empresa; 'não pode ser membro') mantendo os trechos antigos para o rollback.
- supabase/tests/cargo_dev.sql, cargo_equivalencia.sql, identidade_por_empresa.sql, isolamento_tenant.sql, catalogo_secdef.sql, integridade_tenant.sql, definer_sem_tenant.sql: Reescrever 5d/7e/7f/7g/7h/7i e a grade 4/4b para a assinatura sem default e a contagem só de admin; roteiro novo de plataforma sem membership.
- scripts/perf/conta-a-conta.mjs:354, scripts/db/mutacoes.mjs (:549, :1378, :2688, :3677), scripts/seed.ts, scripts/smoke/persona.ts, src/lib/validators/cargo-em-membros.test.ts:289, src/lib/itens/migrations-f38.test.ts:740: Oráculo e injetor de mutações com o corpo novo; seed e personas deixam de criar contas dev como membros.

## riscos
- Fail-open: `if ... and not existe_outro_admin_ativo(...) then raise` não dispara se a função devolver NULL. O corpo novo tem de devolver sempre boolean, com `p_escopo is not null and exists(...)`. Uma versão `m.empresa_id = p_escopo` sem o `is not null` em SQL escalar também devolve false por causa do `exists`, mas deixe a intenção escrita e provada por teste.
- `create or replace` NÃO remove o default de p_escopo (erro 42P13): sem DROP+CREATE o 'sem default legado' não acontece. O DROP derruba o grant e o catálogo (revogar de novo dos 4 papéis) e muda o oid; os corpos plpgsql que a chamam resolvem por nome, mas catalogo_secdef, integridade_tenant, o injetor e o diff-tipos citam a assinatura.
- membros_guarda_dev e profiles_guarda_dev se calam na janela estoque.gestao_usuarios, que as RPCs abrem: a recusa do cargo 'dev' e da conta de plataforma precisa estar ANTES do `return` da janela ou em CHECK/gatilho próprio, senão vincular_conta (que abre a janela e insere o papel pedido) continua concedendo dev.
- Ordem do apply: se as memberships forem removidas antes de e_plataforma() deixar de olhar membros, o Johnny perde acesso a tudo; se e_plataforma() mudar antes, nada se perde (expandir primeiro). O delete das 2 memberships dev exige a janela (0153:91-99 e :106-125), e a FK composta apaga os 6 vínculos em cascata: backup em backups_migration ANTES.
- Perda da 'ativo' por empresa para a plataforma: definir_status_usuario não consegue mais desativar a conta de plataforma; revogar acesso passa a ser só excluido_em, ban no Auth ou remover de plataforma_admins (nenhum caminho de produto existe hoje, nem RPC de gestão de plataforma_admins).
- A plataforma deixa de contar como admin: se uma empresa ficar só com a plataforma como 'administrador efetivo', a trava recusa rebaixar/desativar o único `admin` real, o que é o desejado, mas exige que cada empresa tenha ao menos 1 admin com membership. A WAP precisa de pelo menos 1 `admin` ativo (o número real não foi medido: não há acesso ao banco).
- O comentário de validators/admin.ts diz que o autor 'está sempre na lista de admins'; com a plataforma como autora isso deixa de ser verdade e a segunda trava fica alcançável (mensagem MSG_ULTIMO_ADMIN para a plataforma).
- profiles_guarda_dev depende de profiles.papel (coluna congelada) para 'é dev' além de membros: o valor atual dessa coluna para as 2 contas não foi verificável sem banco. Trocar o 'é dev' por plataforma_admins elimina a dependência.
- A 'frase do gatilho' (membros_guarda_dev) e as frases de 'Só um desenvolvedor...' ficam obsoletas e o app as mapeia por trechos (soUmDesenvolvedor, usuarioEDesenvolvedor); mudar a frase sem mapear no app mostra erro genérico.
- cargo_dev.sql e a grade cargo_equivalencia.sql foram escritos para o mundo com dev em membros; cobrem 5d/7e-7i/4 e terão que ser reescritos, não só ajustados, senão o CI fica vermelho por razão errada.

## nao_verificado
- O valor atual de profiles.papel e profiles.ativo (colunas congeladas) para as 2 contas de plataforma: não consultei banco.
- Se o ledger de produção e do ensaio realmente tem a 0223 aplicada (ficha diz que a F69 está no ar com contração; só li o arquivo).
- Número real de admins ativos da WAP (a WAP terá ao menos 1 admin depois que os devs saírem da contagem?).
- Se o corpo vivo no banco (pg_proc.prosrc) de exigir_gestao_de/definir_*/apagar_usuario/existe_outro_admin_ativo é idêntico ao arquivo; a nota de memória 'corpo vivo diverge do arquivo' vale para apagar_movimentacao/resetar_acervo/transferir_item, mas não rodei corpo-vigente.mjs nem comparei md5 contra banco (proibido acessar banco; li só os arquivos).
- As linhas exatas dentro do 0189 para as guardas de 'conta de outra empresa' em apagar_usuario e encerrar_sessoes_usuario aparecem aproximadas (~275-279, ~325-329) porque a leitura foi do arquivo completo sem numeração por linha; o fim do arquivo mostra 0189:288 (apagar) e 0189:154/194 como as chamadas de existe_outro_admin_ativo com certeza (obtidas por grep).
- Se apagar_ativos_conflito_filiais (corpo vigente 0199:508) ainda cita empresa_legada() (a 0191:509 cita no antigo); li só o trecho inicial até a guarda e_admin_na.
- Se existe algum caminho de produto/script que insira em plataforma_admins (a tabela tem RLS ligada e nenhuma policy; não encontrei RPC de escrita nas migrations 0154-0223).
- Os textos dos testes de mesa TypeScript que verificam rótulos/aridades (cargo-em-membros.test.ts:289, migrations-f38.test.ts:740) foram só localizados, não lidos.
