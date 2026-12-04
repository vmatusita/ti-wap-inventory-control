<!-- F69B — leitura de subagente (sonnet), 01/12/2026, só leitura do commit d4e8f8f1, sem banco. NÃO verificada linha a linha: o PLAN-F69B.md é o que vale; isto é o material de onde ele saiu. -->

# funcoes-acesso

## resumo
Leitura de 222 arquivos de supabase/migrations (0001 a 0223, HEAD d4e8f8f1). Resultado central: so 5 corpos precisam mudar na F69B (e_plataforma, papel_atual e as 4 funcoes de conjunto, mais perfis_de_colegas, ou seja 6 funcoes em 6 create or replace). As outras 12 funcoes da lista ja derivam delas ou ja tem o ramo da plataforma e NAO mudam de corpo: e_admin e pode_escrever (so chamam papel_atual(); passam a valer para a plataforma assim que papel_atual() devolver 'dev'), papel_na_empresa (ramo e_plataforma() e o 2o teste, logo depois de p_empresa nulo e antes da membership), e_admin_na/e_dev_na/pode_escrever_na/pode_escrever_unidade, pode_ler_arquivo_termo, pode_escrever_termo(uuid,uuid[]), guarda_acervo (gatilho). empresa_legada() nao muda (so perde consumidores; fica 1 permanente, empresas_com_modelo_de_termo). HOJE a plataforma (2 contas dev, membros dev ativos da WAP) responde dev em toda empresa via as funcoes *_na, mas nas 55 policies de conjunto so enxerga a WAP (os conjuntos vem de membros). SEM a membership e SEM mudar nada: e_plataforma() vira false (o corpo da 0154 faz join em membros na empresa_legada()), papel_atual() vira NULL, os 4 conjuntos e perfis_de_colegas() vazios, papel_na_empresa() NULL: a plataforma perde TUDO (le zero linhas e ve zero perfis, nem o proprio). FORMA F59: o ramo DENTRO do corpo de funcao stable/sem argumento/security definer preserva a forma, porque o texto das 62 policies nao muda e cada funcao continua chamada como (select f()) ou = any(array(select f())) uma vez por statement (InitPlan). A trava (predicado-policies.mjs, R1/R2/R3) julga so o texto da policy, nunca o corpo da funcao; o custo novo e uma chamada a e_plataforma() (lookup na PK de plataforma_admins, 2 linhas) dentro de cada avaliacao de InitPlan; isso e inferencia de plano, NAO medido (sem banco). Os 3 pontos de atencao pedidos: (1) forma F59 preservada; (2) e_dev( em guarda_acervo/membros_guarda_dev/profiles_guarda_dev e SO COMENTARIO dentro do corpo (e e_dev() foi derrubada na 0193:59); (3) e_admin()/pode_escrever() valem para a plataforma sem mudar corpo; (4) papel_na_empresa: forma exata abaixo. Divergencia de contagem: reproduzi 19/12/4/24/19/12/6/1/1/1 do enunciado EXCETO e_admin, que da 20 policies (27 ocorrencias), nao 24; o 24 e de empresas_de_admin (20 de e_admin + 4 policies de backups-import que usam so empresas_de_admin).

## itens

### e_plataforma()
- onde: supabase/migrations/0154_plataforma_admins.sql:53-71 (unica definicao; grants 76-77). Mutacao-ancora: scripts/db/mutacoes.mjs:2606-2618 (troca `     where pa.profile_id = (select auth.uid())\n`).
- hoje: sql, STABLE, SECURITY DEFINER, search_path = '' ; revoke all de public, anon, service_role; grant execute a authenticated. Corpo: exists( plataforma_admins pa JOIN profiles p ON p.id=pa.profile_id JOIN membros m ON m.profile_id=pa.profile_id AND m.empresa_id = public.empresa_legada() WHERE pa.profile_id=(select auth.uid()) AND p.excluido_em is null AND m.ativo ). Nunca NULL. Para a plataforma hoje: true (tem linha em plataforma_admins, perfil vivo, membership dev ativa na WAP).
- sem_membership: false para as 2 contas: o JOIN em membros na empresa_legada() nao acha linha. Como papel_na_empresa (0185:48-49), apagar_usuario, encerrar_sessoes_usuario, registrar_limpeza_termos_sem_linha, conta_por_email, vincular_conta e conferir_troca_de_email (7 corpos vigentes que citam e_plataforma) dependem dela, todas deixam de reconhecer a plataforma.
- proposta: create or replace com a MESMA assinatura/atributos/grants: exists( plataforma_admins pa JOIN profiles p ON p.id=pa.profile_id WHERE pa.profile_id=(select auth.uid()) AND p.excluido_em is null ). Sem membros e sem empresa_legada(). Manter a linha `     where pa.profile_id = (select auth.uid())` identica (ancora da mutacao f62-e-plataforma-responde-por-qualquer-um). Efeito colateral a escrever na ata: o caso 'desativado' (m.ativo=false) deixa de existir para a plataforma; a conta so sai por DELETE em plataforma_admins ou por arquivamento do perfil (excluido_em).
- prova: Roteiro novo de plataforma sem membership em supabase/tests/: logar como conta de plataforma SEM linha em membros e provar e_plataforma()=true; sem sessao, sem linha em plataforma_admins, perfil arquivado = false (nunca NULL); catalogo: prosecdef=t, provolatile=s, proconfig={search_path=""}, EXECUTE de authenticated e nao de anon/service_role; mutacao e-plataforma-responde-por-qualquer-um continua derrubada pelo cenario 9f de isolamento_tenant.sql; teste de mesa 'nenhuma funcao de public cita empresa_legada()' (PLANO-MULTIEMPRESA.md F69B) via scripts/db/corpo-vigente.mjs.

### papel_atual()
- onde: supabase/migrations/0188_piso_cargo_mais_forte.sql:29-49 (corpo vigente; antes 0158:91, 0073:118, 0062:46). Grants: 0062:62-63.
- hoje: sql, STABLE, SECURITY DEFINER, search_path = public; revoke all de public, anon; grant execute a authenticated (service_role nao revogado). Corpo: o cargo MAIS FORTE entre as memberships ATIVAS de auth.uid() com perfil nao arquivado (order by case dev 0, admin 1, operador 2, else 3 limit 1); NULL sem sessao/sem membership ativa/arquivado. Plataforma hoje: 'dev' (membership dev na WAP).
- sem_membership: NULL: nenhuma linha em membros. Todo o piso `(select papel_atual()) is not null` das 19 policies de leitura reprova, e e_admin()/pode_escrever() viram false.
- proposta: Ramo da plataforma PRIMEIRO (a plataforma e dev mesmo se tiver membership menor em outra empresa): select case when public.e_plataforma() then 'dev'::public.papel_usuario else (select m.papel from public.membros m join public.profiles p on p.id=m.profile_id where m.profile_id=(select auth.uid()) and m.ativo and p.excluido_em is null order by case m.papel when 'dev' then 0 when 'admin' then 1 when 'operador' then 2 else 3 end limit 1) end. Mesma assinatura, language sql stable security definer search_path=public. Atencao: o aninhamento muda a indentacao dos trechos `     and m.ativo\n` e `     and p.excluido_em is null\n` ancorados nas mutacoes f62-ponte-esquece-inativo/arquivado (mutacoes.mjs ~2573-2620): trocarNoCorpo reprova ALTO se o trecho sumir (nao e no-op silencioso), entao ajustar o catalogo no mesmo commit.
- prova: cargo_equivalencia.sql (a grade compara o corpo antigo com o vivo): estender com a celula 'plataforma sem membership' -> 'dev'; as demais celulas (arquivado x ativo x cargo) identicas; conta-a-conta (scripts/perf/conta-a-conta.mjs) antes/depois com divergencia 0 para as memberships; roteiro novo: conta de plataforma sem linha em membros enxerga papel_atual()='dev', e conta comum nao; medir-rls.mjs F0 (piso) antes/depois para ver que continua InitPlan (nao medido aqui).

### e_admin()
- onde: supabase/migrations/0072_papel_dev_funcoes.sql:56-64 (unica vigente; grants 0062:83-84).
- hoje: sql, STABLE, SECURITY DEFINER, search_path = public; revoke all de public, anon; grant execute authenticated. Corpo: coalesce(public.papel_atual() in ('admin','dev'), false). Plataforma hoje: true.
- sem_membership: false (papel_atual() NULL, coalesce fecha). As 20 policies que a chamam fecham para a plataforma.
- proposta: NAO muda de corpo: com papel_atual()='dev' para a plataforma, e_admin() e true. Policies que a chamam (20, 27 ocorrencias): import_logs (leitura operador, operador insere); filiais (admin insere/atualiza/apaga); motivos (idem 3); itens (admin atualiza/apaga); kits_modelos (admin insere/atualiza/apaga); eventos_admin (admin le auditoria); pendencias_item (admin reabre); colaboradores (admin atualiza colaborador); tipos_item (admin insere/atualiza tipo); unidades_apelidos (admin insere/apaga apelido). Todas em conjuncao com empresas_de_admin(): o ramo da plataforma nesse conjunto e que decide as empresas.
- prova: cargo_dev.sql / papeis_rls.sql: a plataforma sem membership passa pelo piso e_admin() e so alcanca as empresas de empresas_de_admin(); contagem 20 policies (27 ocorrencias) reproduzida pelo replay de scripts/db/predicado-policies.mjs; e_admin()=false para operador/consulta/desativado/sem sessao inalterado.

### pode_escrever()
- onde: supabase/migrations/0072_papel_dev_funcoes.sql:100-108 (grants 113-114).
- hoje: sql, STABLE, SECURITY DEFINER, search_path = public; revoke all de public, anon; grant authenticated. Corpo: coalesce(papel_atual() in ('dev','admin','operador'), false). Plataforma hoje: true.
- sem_membership: false (papel_atual() NULL).
- proposta: NAO muda de corpo. 4 policies a chamam (todas INSERT, piso de cargo sem filial): relatorios_gerados 'operador gera' (0178:37), anotacoes 'operador anota' (0175:113), colaboradores 'escrita cria colaborador' (0175:44), itens 'escrita cria item' (0175:59); cada uma em conjuncao com empresas_de_escrita().
- prova: Roteiro novo: INSERT dessas 4 tabelas como plataforma sem membership, na WAP e numa 2a empresa de CI, deve passar; como consulta sem membership deve falhar.

### empresas_do_membro()
- onde: supabase/migrations/0157_funcoes_de_conjunto.sql:43-53 (grants 55-56). Mutacao-ancora mutacoes.mjs:2548-2558 (`     and m.ativo\n`).
- hoje: sql, STABLE, SECURITY DEFINER, search_path = '', returns setof uuid; revoke execute de public, anon; grant authenticated. Corpo: membros m JOIN profiles p WHERE m.profile_id=(select auth.uid()) AND m.ativo AND p.excluido_em is null -> m.empresa_id. Plataforma hoje: {WAP}.
- sem_membership: conjunto vazio: as 19 policies de leitura que a usam devolvem 0 linhas.
- proposta: Acrescentar o ramo: select e.id from public.empresas e where public.e_plataforma() UNION select m.empresa_id ... (corpo atual). Mesma assinatura (returns setof uuid, sem parametro). Em `where public.e_plataforma()` sem Var o Postgres trata como qual pseudoconstante (One-Time Filter), avaliada uma vez por execucao do corpo (inferencia, nao medida). Usar UNION (deduplica) e nao UNION ALL. A tabela empresas nao tem coluna de status (0152:80-103) e nao tem policy nem force RLS, entao o dono (definer) le sem recursao (R-ACC-72). Policies (19, todas SELECT, conjuncao com o piso papel_atual): movimentacoes, relatorios_gerados, lancamentos_item, anotacoes, pendencias_item 'pendencias_item leitura operador', operador_filiais, ativos, termos_gerados, filiais, motivos, itens, kits_modelos, colaboradores, tipos_item, unidades_apelidos, import_termos_categoria, import_termos_estado, import_prefixos_patrimonio, membros — todas 'leitura operador' (0175:40-109, 0176:40-88, 0177:22-101, 0178:23-33). Alem delas, perfis_de_colegas() a chama por dentro (0221:34).
- prova: isolamento_tenant.sql (A<->B): a plataforma sem membership ve A e B nas 19 tabelas; admin de A continua sem ver B (cenarios 9e..); mutacao f62-empresas-do-membro-esquece-ativo continua derrubada (anchor `and m.ativo` unico); medir-rls.mjs F4 (conjuncao da F66) para confirmar que o plano mantem InitPlan — NAO medido aqui.

### empresas_de_escrita()
- onde: supabase/migrations/0157_funcoes_de_conjunto.sql:59-70 (grants 72-73). Mutacao-ancora mutacoes.mjs:2561-2571 (`     and m.papel in ('dev', 'admin', 'operador')`).
- hoje: sql, STABLE, SECURITY DEFINER, search_path = '', setof uuid; revoke execute public, anon; grant authenticated. Corpo: membership ativa, perfil vivo, m.papel in ('dev','admin','operador') -> empresa_id. Plataforma hoje: {WAP}.
- sem_membership: vazio: as 12 policies de escrita fecham.
- proposta: Mesmo ramo: select e.id from public.empresas e where public.e_plataforma() UNION (corpo atual). Policies (12): movimentacoes 'operador insere'; relatorios_gerados 'operador gera'; lancamentos_item 'operador lanca'; anotacoes 'operador anota'; pendencias_item 'operador resolve' (UPDATE, 2 ocorrencias); ativos 'operador insere' e 'operador atualiza'; termos_gerados 'operador insere/atualiza/apaga' (0197:68-90); colaboradores 'escrita cria colaborador'; itens 'escrita cria item'.
- prova: isolamento_tenant.sql 9b: consulta continua fora; plataforma sem membership escreve nas 12 tabelas; mutacao f62-empresas-de-escrita-aceita-consulta continua derrubada.

### empresas_de_admin()
- onde: supabase/migrations/0157_funcoes_de_conjunto.sql:76-87 (grants 89-90). Mutacao-ancora mutacoes.mjs:2574-2586.
- hoje: sql, STABLE, SECURITY DEFINER, search_path = '', setof uuid; revoke execute public, anon; grant authenticated. Corpo: m.papel in ('dev','admin'). Plataforma hoje: {WAP}.
- sem_membership: vazio: as 24 policies fecham.
- proposta: Mesmo ramo (todas as empresas). Policies (24): as 20 que tambem chamam e_admin() (import_logs x2, filiais x3, motivos x3, itens x2, kits_modelos x3, eventos_admin, pendencias_item 'admin reabre', colaboradores 'admin atualiza colaborador', tipos_item x2, unidades_apelidos x2) MAIS 4 do bucket storage.objects 'backups-import leitura/insere/atualiza/apaga operador' (0199:25-40). A leitura de backups-import ainda tem o ramo `caminho_backup_legado(name) and e_admin_na(empresa_legada())` (0199:27-28), que ja vale para a plataforma via papel_na_empresa.
- prova: isolamento_tenant.sql 9b; storage: a plataforma sem membership le/insere/apaga em backups-import de qualquer empresa; mutacao f62-empresas-de-admin-aceita-operador derrubada.

### unidades_de_escrita()
- onde: supabase/migrations/0157_funcoes_de_conjunto.sql:93-111 (grants 113-114). Mutacao-ancora mutacoes.mjs:2589-2602 (`    join public.filiais f on f.empresa_id = m.empresa_id\n`).
- hoje: sql, STABLE, SECURITY DEFINER, search_path = '', returns table(empresa_id uuid, filial_id smallint); revoke execute public, anon; grant authenticated. Dois ramos em UNION: (a) membership dev/admin -> TODAS as filiais da propria empresa (inclusive desativadas); (b) membership operador -> filiais de operador_filiais vinculadas. Plataforma hoje: todas as filiais da WAP pelo ramo (a); os 3 vinculos de operador_filiais de cada conta dev NAO sao usados (o ramo (b) exige m.papel='operador').
- sem_membership: vazio: as 6 policies de escrita por par (empresa,filial) fecham.
- proposta: Terceiro ramo no UNION: select f.empresa_id, f.id from public.filiais f where public.e_plataforma() (todas as filiais de todas as empresas, sem filtro f.ativo, como o ramo admin). Manter os dois ramos e o texto do join do ramo (a) intactos. Policies (6): movimentacoes 'operador insere' (0176:59, 2 ocorrencias), lancamentos_item 'operador lanca', pendencias_item 'operador resolve' (2) e 'admin reabre' (2), ativos 'operador insere' e 'operador atualiza' (2); forma (empresa_id, filial_id) in (select u.empresa_id, u.filial_id from public.unidades_de_escrita() u), subselect nao correlacionado (hashed SubPlan, avaliado uma vez).
- prova: isolamento_tenant.sql 9d (admin de A nao recebe filiais de B) continua; mutacao f62-unidades-de-escrita-cruza-empresa derrubada; roteiro novo: INSERT em ativos/movimentacoes numa filial da empresa B como plataforma sem membership passa; os 6 vinculos de filial das contas dev saem sem mudar nenhuma resposta (provar antes de apagar).

### perfis_de_colegas()
- onde: supabase/migrations/0221_leitura_de_perfis_por_colega.sql:27-37 (grants 42-43). Consumidor unico: policy profiles 'leitura operador' (0221:45).
- hoje: sql, STABLE, SECURITY DEFINER, search_path = '', returns setof uuid; revoke all de public, anon, authenticated, service_role e grant execute a authenticated. Corpo: select distinct m.profile_id from membros m where m.empresa_id in (select public.empresas_do_membro()). Plataforma hoje: perfis de todos os membros da WAP (incl. o dela).
- sem_membership: vazio: a plataforma nao le nem o proprio perfil; e todo membro da WAP deixa de ler o nome das 2 contas dev (autoria de movimentacoes, termos, anotacoes), porque elas deixam de ser 'colegas'.
- proposta: Tres ramos em UNION: (1) select p.id from public.profiles p where public.e_plataforma() (tudo, inclusive perfis sem membership e arquivados); (2) o corpo atual (colegas: membership de qualquer situacao numa empresa de empresas_do_membro()); (3) select pa.profile_id from public.plataforma_admins pa join public.profiles p on p.id=pa.profile_id where p.excluido_em is null and exists (select 1 from public.empresas_do_membro()) — perfis VIVOS da plataforma legiveis por todo membro ativo. Efeito a decidir em ata: o filtro 'vivos' faz uma plataforma arquivada sumir da leitura (o nome some do historico), ao contrario dos colegas, cujo historico e mantido; se isso nao for desejado, tirar o filtro p.excluido_em do ramo 3. A policy NAO muda (id = any(array(select public.perfis_de_colegas()))), logo a forma F59 e a trava de texto continuam as mesmas.
- prova: Roteiro novo: (a) membro ativo da WAP le o perfil das 2 contas dev sem elas serem membros; (b) membro de B nao le perfil de membro de A (continua), mas le o da plataforma; (c) consulta/desativado/arquivado/sem sessao le zero; (d) a plataforma le todos. scripts/perf/conta-a-conta.mjs fases f69-antes/f69-depois (FASES_F69, linha 815) com o oraculo atualizado: conta WAP divergencia 0. Mutacoes: a existente em mutacoes.mjs para perfis_de_colegas (se houver) precisa dos novos trechos.

### papel_na_empresa(uuid)
- onde: supabase/migrations/0185_cargo_por_empresa.sql:39-60 (grants 172,179).
- hoje: sql, STABLE, SECURITY DEFINER, search_path = ''; revoke all de public, anon, service_role; grant authenticated. Forma exata: select case when p_empresa is null then null::papel_usuario [1o teste]; when public.e_plataforma() and exists (select 1 from public.empresas e where e.id = p_empresa) then 'dev' [2o teste, ANTES da membership]; else (select m.papel from membros m join profiles p ... where m.profile_id=(select auth.uid()) and m.empresa_id=p_empresa and m.ativo and p.excluido_em is null) [3o] end. Plataforma hoje: 'dev' em TODA empresa que existe.
- sem_membership: NULL em toda empresa (e_plataforma() false e nao ha membership). So conserta por e_plataforma().
- proposta: NAO muda de corpo; a F69B so troca a definicao de e_plataforma(). A ordem (empresa nula, depois plataforma+empresa existente, depois membership) ja e a correta.
- prova: cargo_por_empresa.sql / cargo_equivalencia.sql: plataforma sem membership -> 'dev' em A e B; empresa inexistente -> NULL; mutacao f62-ponte-responde-pela-empresa-errada (anchor `and m.empresa_id = p_empresa`) continua derrubada.

### e_admin_na(uuid) / e_dev_na(uuid) / pode_escrever_na(uuid)
- onde: supabase/migrations/0185_cargo_por_empresa.sql:62-70, 72-80, 82-90 (grants 173-175,180-182).
- hoje: As tres: sql STABLE SECURITY DEFINER search_path='', revoke all public/anon/service_role, grant authenticated. Derivam de papel_na_empresa: in ('dev','admin'), = 'dev', in ('dev','admin','operador'), com coalesce(...,false). Plataforma hoje: true em toda empresa existente. Policies: e_admin_na 1 (storage.objects 'backups-import leitura operador', 0199:25, ramo legado); e_dev_na 1 (public._bkp_relatorios_gerados_f6a 'dev le backup f6a', 0187:59); pode_escrever_na 0 policies.
- sem_membership: false (papel_na_empresa NULL).
- proposta: NAO mudam. Corrigem-se sozinhas com e_plataforma(). As 2 policies que ainda citam empresa_legada() (backups-import leitura, dev le backup f6a) ficam como estao (permanece fora do escopo desta funcao).
- prova: cargo_por_empresa.sql: tabela plataforma-sem-membership x {A,B} x 3 funcoes.

### pode_escrever_unidade(uuid,smallint)
- onde: supabase/migrations/0185_cargo_por_empresa.sql:112-152 (grants 176,183). Consumidor: pode_escrever_filial (0186:32-45 delega a ela) e, indiretamente, pode_escrever_termo(uuid,uuid[]).
- hoje: plpgsql STABLE SECURITY DEFINER search_path=''; revoke all public/anon/service_role; grant authenticated. Ordem: (1) p_empresa ou p_filial nulo -> false; (2) filial_da_empresa(p_empresa,p_filial) senao false; (3) v_papel := papel_na_empresa(p_empresa); dev/admin -> true; operador -> exists em operador_filiais da SUA membership naquela empresa; senao false. Plataforma hoje: true em qualquer filial de qualquer empresa existente.
- sem_membership: false (v_papel NULL).
- proposta: NAO muda: a plataforma cai no 'dev' do passo (3); os vinculos de operador_filiais nunca foram usados por dev, entao apagar os 6 vinculos das contas dev nao altera esta resposta.
- prova: cargo_por_empresa.sql + cargo_equivalencia.sql celula 3 (vinculo); mutacao f62-vinculo-de-qualquer-membership continua derrubada.

### pode_ler_arquivo_termo(text)
- onde: supabase/migrations/0198_contracao_termos_pela_linha.sql:26-41 (grants 0129:54-55). Policy: storage.objects 'termos leitura operador' (0129:84).
- hoje: sql STABLE SECURITY DEFINER search_path=public; revoke all public/anon; grant authenticated. Corpo: exists(termos_gerados t where t.arquivo_path = p_nome and papel_na_empresa(t.empresa_id) is not null). Plataforma hoje: le o .docx de toda empresa.
- sem_membership: false (papel_na_empresa NULL).
- proposta: NAO muda (depende so de papel_na_empresa).
- prova: storage_termo.sql: a plataforma sem membership le o termo de A e de B; objeto sem linha continua ilegivel para todos da sessao.

### pode_escrever_termo(uuid,uuid[])
- onde: supabase/migrations/0197_termo_pela_empresa_da_linha.sql:26-45 (grants 50-51). Vigente: a antiga pode_escrever_termo(uuid[]) foi derrubada em 0198:74. Consumidores: termos_gerados 'operador insere/atualiza/apaga' (0197:68-90) e pode_escrever_arquivo_termo (0198:46).
- hoje: sql STABLE SECURITY DEFINER search_path=public; revoke all public/anon/service_role; grant authenticated. Termo sem ativo -> e_admin_na(p_empresa); com ativos -> todos os ativos existem e pode_escrever_filial(a.filial_id). Plataforma hoje: true.
- sem_membership: false.
- proposta: NAO muda.
- prova: storage_termo.sql e a policy de termos_gerados: apagar/gravar termo degenerado e com ativo como plataforma sem membership.

### guarda_acervo() (gatilho)
- onde: supabase/migrations/0081_guarda_acervo.sql:87-121 (revoke 127; triggers 136,143,151).
- hoje: plpgsql, VOLATILE (default, nao declarada), SECURITY DEFINER, search_path = public; revoke all de public, anon, authenticated, service_role (funcao de trigger, ninguem chama). NAO chama e_dev() nem e_admin(): decide so por current_setting('estoque.dev_destrutivo') = 'on' (janela aberta pelas RPCs oficiais) e por tg_op. As citacoes a e_dev() (linha 96) e e_admin() (97) sao COMENTARIOS dentro do corpo `--`.
- sem_membership: igual a hoje: nao depende de papel nenhum. Quem decide 'pode?' sao as RPCs da Zona destrutiva que abrem a janela.
- proposta: NAO muda. O corpo so seria afetado se a F69B trocasse as guardas das RPCs que abrem a janela (fora da lista a1).
- prova: Mutacoes/roteiro existentes da F23 (acervo imutavel) sem alteracao; teste de mesa: a regex de corpo vigente nao deve achar chamada real a e_dev(.

### membros_guarda_dev() e profiles_guarda_dev() (checagem pedida do e_dev()
- onde: 0153_membros.sql:84-125 (linha 94 e comentario) ; 0158_cargo_em_membros.sql:448-... (linha 470 e comentario); e_dev() derrubada em 0193_contracao_assinaturas_antigas.sql:59.
- hoje: As tres funcoes (inclui guarda_acervo) citam 'e_dev()' SO em comentarios `--` dentro de corpo $$; nenhuma chamada real. e_dev() existiu na 0072:76 e nao existe mais no banco desde a 0193. As chamadas reais `if not public.e_dev()` das linhas 0158:232 e 0158:403 estavam em RPCs de gestao ja recriadas depois. scripts/db/corpo-vigente.mjs com semComentarios preserva comentario dentro de corpo $$, por isso uma varredura ingenua os acusa (membros_guarda_dev, profiles_guarda_dev e guarda_acervo apareceram como 'citam e_admin(' no meu varredor).
- sem_membership: membros_guarda_dev recusa conceder/mexer em cargo dev dentro de membros; com a plataforma fora de membros o INSERT de papel='dev' continua recusado (0153:104-108) — a regra 'cargo dev so da plataforma' e decisao da F69B.
- proposta: O reescrito de membros_guarda_dev fica para outra tarefa; para a a1: nenhuma das tres precisa mudar por causa de e_dev().
- prova: grep + varredura sobre corpo sem comentarios: zero chamada a e_dev( em corpo vigente; teste de mesa sugerido: nenhuma funcao de public chama e_dev().

### empresa_legada()
- onde: supabase/migrations/0152_raiz_do_tenant.sql:60-68 (grants 73-74).
- hoje: sql, STABLE, SECURITY INVOKER, search_path = ''; revoke execute public, anon; grant authenticated e service_role. Devolve a constante '00000000-0000-4000-a000-000000000001'. Corpos vigentes que a chamam (varredura): e_plataforma, existe_outro_admin_ativo(uuid,uuid), dev_checagens_integridade, ultima_migracao_aplicada, checagens_integridade_resumo, ledger_de_migracoes, checagens_integridade_nucleo (7 que a F69B tira) e empresas_com_modelo_de_termo (0192, permanente) = 8 chamadores; mais 2 policies (backups-import leitura, 'dev le backup f6a').
- sem_membership: inalterada.
- proposta: NAO muda; ela fica (a permanente e a catraca). Desta lista, e_plataforma() e as de observabilidade/existe_outro_admin_ativo deixam de cita-la.
- prova: teste de mesa de que so empresas_com_modelo_de_termo cita empresa_legada() em corpo vigente (varredura por scripts/db/corpo-vigente.mjs): hoje 8 chamadores.

## numeros
- Migrations lidas (arquivos .sql) / ultima: 222 / 0223_contracao_handle_new_user.sql
- Policies vivas pelo replay de scripts/db/predicado-policies.mjs (falhas do replay): 62 (0 falhas)
- Policies com piso papel_atual(): 19 (todas SELECT; bate com o enunciado)
- Policies com e_admin(): 20 policies, 27 ocorrencias (enunciado diz 24: NAO reproduzido; 24 e empresas_de_admin = 20 + 4 de storage backups-import)
- Policies com pode_escrever(): 4 (INSERT: relatorios_gerados, anotacoes, colaboradores, itens)
- Policies com empresas_de_admin(): 24 (bate)
- Policies com empresas_do_membro(): 19 (bate; mais perfis_de_colegas que a chama no corpo)
- Policies com empresas_de_escrita(): 12 (bate)
- Policies com unidades_de_escrita(): 6 (bate; 10 ocorrencias)
- Policies com perfis_de_colegas(): 1 (profiles 'leitura operador', 0221:45)
- Policies com e_admin_na() / e_dev_na(): 1 (storage.objects backups-import leitura) / 1 (_bkp_relatorios_gerados_f6a 'dev le backup f6a')
- Policies que citam papel_na_empresa/pode_escrever_na/pode_escrever_unidade/pode_escrever_filial/e_plataforma: 0 cada
- Policies que ainda citam empresa_legada(): 2 (backups-import leitura 0199:25; dev le backup f6a 0187:59)
- Policies com conjunto de empresas (uniao das 4 funcoes + piso conforme enunciado): 55 de 62 segundo PLANO-MULTIEMPRESA.md (nao recontei a uniao)
- Corpos vigentes que citam e_plataforma(): 7 (papel_na_empresa, apagar_usuario, encerrar_sessoes_usuario, registrar_limpeza_termos_sem_linha, conta_por_email, vincular_conta, conferir_troca_de_email)
- Corpos vigentes que citam empresa_legada(): 8 chamadores (7 da F69B + empresas_com_modelo_de_termo permanente); empresa_legada() nao e chamada por ela mesma
- Funcoes (lista a1) que precisam de create or replace novo: 6 (e_plataforma, papel_atual, empresas_do_membro, empresas_de_escrita, empresas_de_admin, unidades_de_escrita) + perfis_de_colegas = 7 corpos; 11 de 18 nao mudam
- Vinculos de operador_filiais das contas dev usados pelas funcoes de acesso: 0 (o ramo operador de unidades_de_escrita exige m.papel='operador'; o ramo dev/admin ignora vinculo)

## arquivos_a_mudar
- supabase/migrations/NNNN_plataforma_fora_de_membros.sql (migration nova, create or replace): e_plataforma(), papel_atual(), empresas_do_membro(), empresas_de_escrita(), empresas_de_admin(), unidades_de_escrita(), perfis_de_colegas(): mesmas assinaturas e atributos (create or replace preserva grants); nao editar migrations aplicadas; npm run db:lock no mesmo commit.
- scripts/db/mutacoes.mjs (~2524-2650 e a de perfis_de_colegas): as ancoras de trocarNoCorpo (`     and m.ativo`, `     and p.excluido_em is null`, `     where pa.profile_id = (select auth.uid())`, `     and m.papel in (...)`, join de unidades) devem continuar unicas e exatas; papel_atual muda de indentacao ao aninhar o case; reprova ALTO se sumir.
- supabase/tests/cargo_equivalencia.sql, isolamento_tenant.sql, cargo_por_empresa.sql, cargo_dev.sql, storage_termo.sql, integridade_tenant.sql, catalogo_secdef.sql, definer_sem_tenant.sql, catalogo_policies.sql: celula nova 'plataforma sem membership'; provas A<->B para a plataforma; catalogo de definer (corpo novo lê empresas/filiais/plataforma_admins); mais um roteiro novo de plataforma sem membership.
- scripts/perf/conta-a-conta.mjs e medir-rls.mjs (e seus .test.mts): oraculos f69b-antes/depois conta a conta; medir F0 (piso) e F4 (conjuncao) com a identidade da plataforma, se o instrumento suportar escolher essa identidade (nao verifiquei).
- supabase/rollback/F69B-desfaz.sql, docs/RUNBOOK-BANCO.md (Anexo F69B), docs/ADR-002-papeis-e-permissoes.md, docs/MATRIZ-REGRAS.md, scripts/seed.ts, scripts/smoke/persona.ts, src/lib/versoes/registry.ts, package.json: rollback devolve os corpos da 0154/0188/0157/0221; ata das decisoes (ramo da plataforma, 'vivos', desativado da plataforma); seed/persona que criam dev como membro; versao/tag por regra 8.

## riscos
- Risco de ORDEM: a membership das 2 contas dev so pode sair DEPOIS de e_plataforma(), papel_atual(), os 4 conjuntos e perfis_de_colegas() ja terem o ramo da plataforma. Se a ordem inverter (ou se e_plataforma() for trocada sem papel_atual()), as 2 contas ficam sem leitura e sem escrita em tudo (papel_atual NULL, conjuntos vazios, perfis vazios) — incluindo a propria tela /dev para consertar.
- Mistura de empresas ate a F70: com o ramo 'todas as empresas', a plataforma passa a ler/escrever TODAS as empresas no mesmo statement; qualquer query do app que hoje depende de a membership limitar a leitura a WAP (sem filtro explicito por empresa na sessao) devolveria linhas de varias empresas para a plataforma assim que existir uma 2a empresa. Producao tem hoje so a WAP, o ensaio nao tem plataforma, entao so o CI/2a empresa prova isso. Nao verifiquei o lado TS (fora do escopo a1).
- Divergencia de simetria: hoje as funcoes *_na ja dao 'dev' em toda empresa, mas as policies via conjuntos nao; depois da F69B as duas passam a concordar. Quem testa 'plataforma ve so a WAP nas policies' perde essa propriedade (cenario 10e invertido de isolamento_tenant.sql, memoria F67).
- perfis_de_colegas(): o filtro 'perfil vivo' do ramo da plataforma faz o nome de uma plataforma arquivada sumir da leitura dos membros (a autoria historica perderia o nome), diferente dos colegas desativados. Decisao a registrar em ata.
- Custo de plano: cada InitPlan de papel_atual/e_admin/pode_escrever/conjunto passa a chamar e_plataforma() (+1 lookup PK em plataforma_admins por avaliacao; 2 a 4 por statement nas policies com piso + recorte + unidades). Pequeno por construcao, mas o p95 de TTFB e ruidoso (memoria F66, ata (n)); medir com medir-rls.mjs antes de concluir.
- e_plataforma() deixa de ter o caso 'desativado': sem membership nao ha m.ativo. Desativar uma conta de plataforma passa a ser DELETE em plataforma_admins ou arquivar o perfil; e plataforma_admins e fotografia (0154:comment), sem sincronia com cargo dev.
- As mutacoes do injetor ancoram em trechos de indentacao exata dos corpos vigentes (trocarNoCorpo exige exatamente 1 ocorrencia): reescrever o corpo de papel_atual com o case aninhado quebra 2 mutacoes (reprova alto, nao silenciosamente) e exige reescrever o catalogo no mesmo commit.
- Divergencia de contagem do enunciado para e_admin (24 vs 20 policies/27 ocorrencias): conferir qual numero a ordem F69B usa antes de escrever o teste que o fixa.

## nao_verificado
- Nenhum banco foi consultado (proibido): grants vivos de service_role em papel_atual/e_admin/pode_escrever/conjuntos (a 0062/0072/0157 so revogam de public/anon; o EXECUTE de service_role vem do default ACL nos bancos vivos, conforme a memoria do projeto, nao confirmei em catalogo), prosrc md5 dos bancos vivos e se o corpo vivo coincide com o arquivo.
- Custo e forma de plano do ramo da plataforma (One-Time Filter para `where public.e_plataforma()` sem Var; InitPlan preservado) e inferencia da doutrina F59 e do comportamento do Postgres, nao medida com explain; scripts/perf/medir-rls.mjs nao foi executado (exige canal MCP/API) e nao confirmei se ele sabe escolher uma identidade de plataforma sem membership.
- Lado TS (eAdminAtivo em src/lib/validators/admin.ts, idsDeAdminsAtivos em src/lib/queries/admin.ts) e existe_outro_admin_ativo/membros_guarda_dev/apagar_usuario etc.: fora da tarefa a1, nao analisados alem do que aparece nas listas de chamadores.
- Se algum `create policy`/`alter policy` fora do alcance do replay (DDL dinamico) existe: o replay reportou 0 falhas e 62 policies vivas, mas nao comparei com o catalogo vivo (supabase/tests/catalogo_policies.sql so no CI).
- As linhas finais exatas (fim) de alguns corpos citados sao aproximadas (inicio do create or replace conferido por grep; o fim derivado da leitura).
- A origem do numero 24 para e_admin no enunciado nao foi encontrada em docs; so o 24 de empresas_de_admin coincide.
- Nao li ADR-002 nem o RUNBOOK por inteiro: li as passagens sobre F59/InitPlan (RUNBOOK-BANCO.md 633, 1215-1240; ADR-002 linha 99) e as regras R-ACC-63..72 da MATRIZ (linhas 659-668); a leitura de docs/PLAN-F69.md e PLANO-MULTIEMPRESA.md F69B (1813-1870) foi parcial.
