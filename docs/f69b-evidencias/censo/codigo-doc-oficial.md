<!-- F69B — leitura de subagente (sonnet), 01/12/2026, só leitura do commit d4e8f8f1, sem banco. NÃO verificada linha a linha: o PLAN-F69B.md é o que vale; isto é o material de onde ele saiu. -->

# doc-oficial

## resumo
Fontes oficiais lidas por WebFetch (o Context7 foi carregado, mas não usei). Os pontos 1a, 1b, 2, 3, 5a e 5b têm trecho citado. No ponto 4 só o contrato de auth.uid() foi confirmado. Não foi confirmado em texto oficial: o mecanismo de leitura de request.jwt.claims por auth.uid(), a janela de DROP+CREATE entre sessões e a regra de promoção a InitPlan no manual do PG. A mensagem 'cannot remove parameter defaults from existing function' não está no manual; veio do fonte pg_proc.c REL_17_STABLE.

## itens

### (1a) CREATE OR REPLACE FUNCTION pode remover o DEFAULT de um parâmetro?
- onde: https://www.postgresql.org/docs/17/sql-createfunction.html ; https://raw.githubusercontent.com/postgres/postgres/REL_17_STABLE/src/backend/catalog/pg_proc.c
- hoje: Não. O código (ProcedureCreate) emite 'cannot remove parameter defaults from existing function' com hint 'Use DROP FUNCTION <assinatura> first.', quando list_length(parameterDefaults) < oldproc->pronargdefaults. Manual: 'It is not possible to change the name or argument types'; 'To do that, you must drop and recreate the function.' (tipo de retorno); 'You cannot change the name already assigned to any input parameter'; 'the ownership and permissions of the function do not change'. Adicionar ou manter defaults é permitido.
- sem_membership: Não se aplica: é regra do PostgreSQL, independente de membership.
- proposta: Funções cujo default legado (empresa_legada()) será removido exigem DROP FUNCTION + CREATE na mesma migration, sem CASCADE, reaplicando GRANT/REVOKE, owner e comment (o DROP os perde). As demais seguem com create or replace.
- prova: Ensaio: create or replace sem o default deve dar o erro acima; com DROP+CREATE deve passar e has_function_privilege conferir os grants.

### (1b) DROP FUNCTION de plpgsql chamada por outras plpgsql falha sem CASCADE? Diferença para BEGIN ATOMIC
- onde: https://www.postgresql.org/docs/17/sql-dropfunction.html ; https://www.postgresql.org/docs/17/sql-createfunction.html
- hoje: RESTRICT é o padrão: 'Refuse to drop the function if any objects depend on it.' CASCADE: 'Automatically drop objects that depend on the function (such as operators or triggers)'. Corpo em string: 'the form using string literals may leave dangling functions'; BEGIN ATOMIC: 'This form tracks dependencies between the function and objects used in the function body' e 'is parsed at function definition time'. Logo, chamadores plpgsql não bloqueiam o DROP; policies, triggers e defaults de coluna sim.
- sem_membership: Não se aplica: é comportamento do PostgreSQL.
- proposta: DROP sem CASCADE passa mesmo com chamadores plpgsql da assinatura antiga e o erro só aparece em execução. Varrer o corpo vivo de todas as funções por empresa_legada()/assinatura antiga antes do apply. Nunca CASCADE (derrubaria policies).
- prova: Roteiro no ensaio/CI: depois da migration, executar cada função chamadora e conferir o corpo vivo por grep; zero ocorrências de empresa_legada.

### (1c) DROP + CREATE na mesma transação deixa janela para outras sessões?
- onde: https://www.postgresql.org/docs/17/explicit-locking.html (só locks de tabela); nenhuma página lida cobre função
- hoje: Não verificado em texto oficial. Confirmado apenas: 'Once acquired, a lock is normally held until the end of the transaction.' A página não diz se DROP/CREATE FUNCTION trava a função. Que DDL é transacional é conhecimento geral, não confirmado aqui.
- sem_membership: Não se aplica.
- proposta: Fazer DROP, CREATE e GRANTs na mesma migration (uma transação). Não prometer janela zero sem prova.
- prova: Ensaio com duas sessões: uma chamando em laço enquanto a outra aplica a migration; nenhum erro 'function does not exist'.

### (2) Subconsulta vira InitPlan quando? STABLE em RLS por linha vs uma vez; (select f()) e = any(array(select f()))
- onde: https://www.postgresql.org/docs/17/xfunc-volatility.html ; https://supabase.com/docs/guides/database/postgres/row-level-security
- hoje: Manual: STABLE 'is guaranteed to return the same results given the same arguments for all rows within a single statement'; 'safe to use an expression containing such a function in an index scan condition'; 'evaluate the comparison value only once, not once at each row'. VOLATILE reavalia por linha. Supabase: 'Wrapping the function causes an initPlan to be run by the Postgres optimizer.' e só vale quando o resultado não depende da linha. A regra textual da promoção a InitPlan não está nas páginas lidas.
- sem_membership: Não se aplica.
- proposta: Chamar as funções de conjunto sempre como (select public.f()) e coluna = any(array(select public.empresas_do_membro())); funções STABLE, sem argumento vindo da linha.
- prova: EXPLAIN de uma consulta sob a role authenticated mostrando InitPlan e a função não chamada por linha.

### (3) Supabase RLS: (select ...) em auth.uid()/funções, security definer em checagem, search_path vazio
- onde: https://supabase.com/docs/guides/database/postgres/row-level-security
- hoje: Confirmado: o select gera initPlan e vale também para funções security definer. 'Set search_path = '' on every security definer function and schema-qualify the names inside it.' A doc usa definer em using, envolvida em select; os exemplos de with check usam auth.uid() direto. Não recomenda definer explicitamente dentro de check.
- sem_membership: Não se aplica.
- proposta: e_plataforma(), papel_atual() e as funções de conjunto ficam stable + security definer + set search_path = '' com nomes qualificados; o ramo da plataforma entra dentro delas, sem policy nova por tabela. Cada definer nova soma 1 ao WARN do advisor.
- prova: Conferir proconfig (search_path vazio) e prosecdef de cada função no ensaio; contar o WARN do advisor antes e depois.

### (4) Claims request.jwt.claims e auth.uid() para a prova com claims numa transação
- onde: https://supabase.com/docs/guides/auth/row-level-security
- hoje: Confirmado só o contrato: auth.uid() 'Returns the ID of the user making the request.' e devolve null sem claim sub. auth.jwt() devolve o JWT; app_metadata serve para autorização e user_metadata não. A página não diz como auth.uid() lê request.jwt.claims; os exemplos citam request.jwt.claim.sub. O mecanismo é conhecimento geral, não verificado.
- sem_membership: Hoje uma conta dev da plataforma só tem poder porque está em membros; sem o ramo da plataforma, com as claims dela e fora de membros a prova daria zero linhas e papel nulo.
- proposta: Prova: begin; resolver ids como dono com set_config; set_config('request.jwt.claims', '{"sub":"<uuid>","role":"authenticated"}', true); set local role authenticated; asserções; rollback. Antes, ler a definição real de auth.uid() no banco de ensaio/CI.
- prova: Roteiro SQL com claims da conta plataforma (fora de membros) lendo e escrevendo em duas empresas, e de um membro comum sem acesso à outra empresa.

### (5a) CHECK NOT VALID + VALIDATE vs CHECK direto em tabela pequena (locks)
- onde: https://www.postgresql.org/docs/17/sql-altertable.html
- hoje: Confirmado: 'most forms of ADD table_constraint require an ACCESS EXCLUSIVE lock'; sem NOT VALID há 'a scan of the table to verify that all existing rows'; com NOT VALID 'this potentially-lengthy scan is skipped'; VALIDATE CONSTRAINT 'acquires a SHARE UPDATE EXCLUSIVE lock'. O padrão documentado é ADD ... NOT VALID e depois VALIDATE CONSTRAINT.
- sem_membership: Não se aplica.
- proposta: Em tabela pequena (membros, plataforma_admins, operador_filiais) o CHECK direto basta: scan e lock curtos. Antes de criar o CHECK de cargo <> 'dev' em membros, a migration tira as 2 contas dev de membros; senão a criação direta falha na linha existente (NOT VALID só adiaria a falha para o VALIDATE).
- prova: No ensaio, contar membros com cargo dev (esperado 0) e aplicar o CHECK; tentar inserir cargo dev e esperar recusa.

### (5b) Gatilho BEFORE INSERT/UPDATE vs CHECK para linha que depende de OUTRA tabela
- onde: https://www.postgresql.org/docs/17/ddl-constraints.html
- hoje: Confirmado: 'PostgreSQL does not support CHECK constraints that reference table data'; 'PostgreSQL assumes that CHECK constraints' conditions are immutable'; 'a custom trigger can be used to implement that.' É checagem pontual na escrita; não revalida o que já existe. Para regra contínua o manual recomenda UNIQUE, EXCLUDE ou FOREIGN KEY.
- sem_membership: Hoje a plataforma é identificada por membros com cargo dev; sem esse vínculo a trava do último admin e a recusa de dev por empresa precisam do gatilho para não depender dele.
- proposta: 'cargo dev não concedível' é regra da própria linha e cabe em CHECK. 'Conta da plataforma não pode ser membro' e 'último administrador' dependem de outra tabela e exigem gatilho (em membros e em plataforma_admins), com lock para não correr em concorrência. A migration também verifica o estado já existente.
- prova: Roteiros que tentam inserir/atualizar a conta da plataforma em membros e rebaixar/desativar o último admin da empresa, esperando recusa; mutação do injetor removendo o gatilho deve reprovar o roteiro.

## numeros
- Páginas oficiais lidas com sucesso: 8 páginas (manual PG17 e docs Supabase) + 1 arquivo do fonte (pg_proc.c REL_17_STABLE)
- Locks: ADD CONSTRAINT vs VALIDATE CONSTRAINT: ACCESS EXCLUSIVE vs SHARE UPDATE EXCLUSIVE
- Chamadas ao Context7: 0

## arquivos_a_mudar
- supabase/migrations/<nova migration F69B>.sql: Funções com DEFAULT removido exigem DROP FUNCTION + CREATE na mesma migration, sem CASCADE, com os grants reaplicados; as demais seguem com create or replace.
- supabase/tests/<roteiro novo F69B>.sql: Provar com claims em transação (set_config antes do set local role), InitPlan no EXPLAIN e a plataforma sem membros lendo e escrevendo como dev.

## riscos
- Plpgsql não rastreia dependências no corpo: o DROP sem CASCADE passa e o erro só aparece em execução.
- CASCADE derrubaria policies e triggers dependentes; nunca usar.
- DROP FUNCTION apaga grants; esquecer o GRANT EXECUTE derruba produção, ensaio ou CI de modos diferentes.
- CHECK não consulta outra tabela e gatilho só vigia a escrita futura.
- Função de conjunto chamada por linha, sem (select ...), perde o InitPlan e pode degradar a RLS.

## nao_verificado
- Se auth.uid() lê request.jwt.claims (com fallback request.jwt.claim.sub): a doc Supabase lida não explica o mecanismo; falta ler a definição no banco de ensaio/CI (não toquei o banco).
- Se DROP+CREATE de função na mesma transação deixa janela para outras sessões e qual lock cai sobre a função: nenhuma página lida traz isso.
- A regra textual do planner que promove subconsulta não correlacionada a InitPlan não foi achada no manual PG17; só a doc Supabase menciona initPlan.
- Que DDL é transacional no PostgreSQL é conhecimento geral, não confirmado por página lida.
- A mensagem 'cannot remove parameter defaults' veio do fonte (resumida pelo WebFetch), não do manual; citação não conferida linha a linha.
- Context7 não foi consultado.
