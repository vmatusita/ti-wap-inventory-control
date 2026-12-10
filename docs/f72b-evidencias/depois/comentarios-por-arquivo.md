# F72B — os comentários por arquivo, antes × depois (10/12/2026; v1.84.0 × HEAD, código = 42f82f5b)

Antes: a tabela-resumo de `A-censo/comentarios.md` (H descreve hoje · X história datada · D duvidosa · código). Depois: as linhas que o
`git diff v1.84.0 HEAD` tira e põe em cada arquivo, e as linhas que AINDA citam as três ou o piso de cargo (a mesma busca do censo:
`\b(e_admin|pode_escrever|papel_atual)\b` e, sem distinção de maiúsculas, `pisos? (de|do) cargo` e `cargo sem empresa`). As 19 que ficam
foram lidas uma a uma: todas datadas ou no passado ("até a F72B", "derrubou na 0258", "era … 0070", a lista de migrations), nenhuma
descreve o hoje com as três. Fora da tabela, como no censo: os testes e o `database.ts` gerado (3 ocorrências de código, que saíram).

| arquivo | antes: H · X · D · código | linhas do diff (− / +) | linhas que citam hoje |
|---|---|---|---|
| `src/app/(app)/admin/importar/page.tsx` | 1 · 0 · 0 · 0 | 1 / 1 | 0 |
| `src/app/(app)/admin/usuarios/page.tsx` | 1 · 0 · 0 · 0 | 1 / 1 | 0 |
| `src/app/(app)/dev/acoes-export.ts` | 1 · 0 · 0 · 0 | 1 / 1 | 0 |
| `src/components/admin/usuarios/auditoria-tabela.tsx` | 1 · 0 · 0 · 0 | 1 / 1 | 0 |
| `src/components/admin/usuarios/status-usuario-acoes.tsx` | 1 · 0 · 0 · 0 | 1 / 1 | 0 |
| `src/components/dev/auditoria-painel.tsx` | 1 · 0 · 0 · 0 | 1 / 1 | 0 |
| `src/components/movimentacoes/nova/checklist-faltantes.tsx` | 1 · 0 · 0 · 0 | 1 / 1 | 0 |
| `src/components/pendencias/mesa-conflitos.tsx` | 1 · 0 · 0 · 0 | 1 / 1 | 0 |
| `src/lib/actions/admin.ts` | 2 · 0 · 0 · 0 | 4 / 5 | 0 |
| `src/lib/actions/colaboradores.ts` | 5 · 0 · 0 · 0 | 5 / 5 | 0 |
| `src/lib/actions/compras.ts` | 1 · 0 · 0 · 0 | 1 / 1 | 0 |
| `src/lib/actions/conflitos.ts` | 1 · 0 · 0 · 0 | 1 / 1 | 0 |
| `src/lib/actions/dev.ts` | 2 · 0 · 0 · 0 | 3 / 3 | 0 |
| `src/lib/actions/exportar.ts` | 1 · 0 · 0 · 0 | 2 / 2 | 0 |
| `src/lib/actions/importar.ts` | 3 · 0 · 0 · 0 | 4 / 4 | 0 |
| `src/lib/actions/itens.ts` | 6 · 0 · 0 · 0 | 7 / 7 | 0 |
| `src/lib/actions/kits.ts` | 1 · 0 · 0 · 0 | 1 / 1 | 0 |
| `src/lib/actions/movimentacoes.ts` | 1 · 0 · 0 · 0 | 1 / 1 | 0 |
| `src/lib/actions/relatorios.ts` | 1 · 0 · 0 · 0 | 1 / 1 | 0 |
| `src/lib/actions/termos.ts` | 1 · 0 · 0 · 0 | 2 / 2 | 0 |
| `src/lib/actions/tipos-item.ts` | 1 · 0 · 0 · 0 | 1 / 1 | 0 |
| `src/lib/auth/CLAUDE.md` | 2 · 3 · 0 · 0 | 4 / 5 | 6 |
| `src/lib/auth/acesso.ts` | 1 · 0 · 0 · 0 | 1 / 1 | 1 |
| `src/lib/auth/papeis.ts` | 5 · 1 · 1 · 0 | 13 / 14 | 2 |
| `src/lib/auth/recorte-leitura.ts` | 1 · 0 · 0 · 0 | 2 / 2 | 1 |
| `src/lib/itens/chave.ts` | 0 · 2 · 0 · 0 | 0 / 0 | 2 |
| `src/lib/queries/dev.ts` | 2 · 0 · 1 · 0 | 5 / 5 | 1 |
| `src/lib/queries/eventos-admin.ts` | 1 · 0 · 0 · 0 | 1 / 1 | 0 |
| `src/lib/queries/relatorios/recorte-filiais.ts` | 1 · 0 · 0 · 0 | 2 / 2 | 1 |
| `src/lib/storage/copiar-antes-de-remover.ts` | 1 · 0 · 0 · 0 | 1 / 1 | 0 |
| `src/lib/supabase/rpc.ts` | 1 · 0 · 0 · 1 | 6 / 2 | 1 |
| `supabase/CLAUDE.md` | 5 · 0 · 0 · 0 | 9 / 9 | 4 |
| **total (32 arquivos)** | **54 · 6 · 2 · 1** | **85 / 84** | **19** |
## As 19 linhas que ainda citam (arquivo:linha)

- src/lib/auth/CLAUDE.md:135: sessão (`contexto_com_marca` desde a F70B — a `contexto_da_sessao` na F70 —, `src/lib/empresa/contexto.ts`) e devolve o cargo e a empresa da escolhida; as policies não le
- src/lib/auth/CLAUDE.md:137: `empresas_de_admin()`, F72B — o piso de cargo saiu das 24 policies, 0254–0257). As três funções sem empresa (`papel_atual()`,
- src/lib/auth/CLAUDE.md:138: `e_admin()`, `pode_escrever()`) foram derrubadas na 0258 e nenhum código do app as chamava (a catraca as recusava). Toda RPC que decide por cargo recebe `p_empresa` como 
- src/lib/auth/CLAUDE.md:161: `0041` (domínios) · `0061`/`0062` (papéis, `papel_atual`/`pode_escrever_filial`) · `0070`
- src/lib/auth/CLAUDE.md:162: (piso de leitura por `ativo`) · `0072` (`e_admin`/`e_dev`/`pode_escrever`, dev tratado como
- src/lib/auth/CLAUDE.md:171: por função do banco) · `0249`–`0253` (F72: o piso `papel_atual() is not null` sai das 19 policies de leitura, que ficam só com o recorte da empresa) · `0254`–`0258` (F72B
- src/lib/auth/acesso.ts:115: // explícita (`empresaDaOperacao()`, que saiu). O cargo SEM empresa (`papel_atual()`) foi só piso de policy (F67); saiu das policies de leitura na F72 e das 24 de escrita
- src/lib/auth/papeis.ts:12: // policies desde a F72B, 0254–0258, que derrubou `papel_atual()` / `e_admin()` / `pode_escrever()`), a rede `profiles_guarda_dev`
- src/lib/auth/papeis.ts:101: // `e_admin()` (desde a F72B nenhuma: decidem pelo conjunto, e a 0258 derrubou a função), e este arquivo o recusaria antes — a action falharia com "restrita a
- src/lib/auth/recorte-leitura.ts:20: // modo leitura a todo logado ativo (o piso era `papel_atual() is not null` no banco, migrations
- src/lib/itens/chave.ts:5: // movimentação (a policy de INSERT de `itens` passou de `e_admin()` para
- src/lib/itens/chave.ts:6: // `pode_escrever()`, 0125). Cadastro aberto sem deduplicação vira catálogo com
- src/lib/queries/dev.ts:39: // 0077 era `e_dev()` → `papel_atual()`; desde a 0229 é `e_plataforma()`). O SERVICE ROLE não carrega identidade: `auth.uid()` é
- src/lib/queries/relatorios/recorte-filiais.ts:28: * empresas_do_membro())))`, 0250; até a F72 era `papel_atual() is not null`, 0070), e o client administrativo do visualizador por senha não passa por RLS: a lista é a
- src/lib/supabase/rpc.ts:21: //    `rotulo_de_ambiente()` devolve NULL em produção (até a F72B, o exemplo era `papel_atual()`, que a
- supabase/CLAUDE.md:22: `security definer` é o POR EMPRESA (`papel_na_empresa` e as derivadas, `pode_escrever_unidade`). **O banco não tem mais cargo sem empresa** (F72B, `0254`–`0258`): as 19 p
- supabase/CLAUDE.md:24: `empresas_de_escrita()`) desde a F72B (`0254`–`0257`); a `0258` derrubou `e_admin()`, `pode_escrever()` e `papel_atual()` (a 6a de
- supabase/CLAUDE.md:53: antes; o da F63, o da F64). **Desde a F72B, o `F72B-desfaz.sql` é o PRIMEIRO rollback de todo roteiro, IMEDIATAMENTE antes do `F72-desfaz.sql`** (recria `papel_atual()`, 
- supabase/CLAUDE.md:155: `'dev'` ANTES da membership, em toda empresa que existe; até a F72B (`0258`) o `papel_atual()` também tinha o ramo). **Quem RECRIAR qualquer das cinco (a F73, por exemplo