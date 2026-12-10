# F72 · Censo dos 24 pisos de cargo (insumo da F72B · fato 6)

Escopo: as 24 policies que têm `e_admin()` ou `pode_escrever()` em conjunção com `empresas_de_admin()` / `empresas_de_escrita()`. Ficam fora deste censo as 19 policies de SELECT com o piso `papel_atual() is not null` (essas são da F72).

Método: leitura do repositório. Grep em `supabase/migrations/`, `src/` (fora de `*.test.*`) e um script de análise (`node`, em scratchpad) que extrai cada `create or replace function` e cada `create/alter/drop policy` na ordem dos arquivos. Nenhum banco foi consultado, nenhum `.env*` foi aberto. As contagens abaixo são as do script, não estimativas.

Contagens medidas:
- 24 policies confirmadas: SELECT 2 · INSERT 10 · UPDATE 7 · DELETE 5.
- Por cargo no corpo: `e_admin()` 20 · `pode_escrever()` 4.
- Funções vigentes de `public` que chamam `e_admin()` ou `pode_escrever()`: 0.
- Chamadas reais de `e_admin`, `pode_escrever` ou `papel_atual` no app (`src/`, fora de testes): 0.

PENDÊNCIA: o corpo vivo (prosrc) das 24 não foi conferido no catálogo de produção, por regra desta tarefa. A memória do projeto registra que o corpo vivo de algumas funções diverge do arquivo. Essa conferência cabe ao agente principal antes da F72B.

---

## 1. As 24 policies

Coluna "última" = última migration que escreve a policy (create ou alter), com linha. Coluna "cargo" = o que o corpo exige. Todas usam `(select public.<fn>())` e `empresa_id = any (array (select public.<conjunto>()))`.

| # | tabela | policy | cmd | última (arquivo:linha) | criada em | cargo | conjunto de empresa |
|---|---|---|---|---|---|---|---|
| 1 | eventos_admin | admin le auditoria | SELECT | 0178_recorte_policies_registros_e_vinculos.sql:51 | 0065_eventos_admin.sql:57 | e_admin | empresas_de_admin |
| 2 | import_logs | leitura operador | SELECT | 0178_recorte_policies_registros_e_vinculos.sql:42 | 0031_import_logs.sql:48 (alter 0063:226) | e_admin | empresas_de_admin |
| 3 | anotacoes | operador anota | INSERT | 0175_recorte_policies_cadastros_do_acervo.sql:113 | 0017_anotacoes.sql:21 | pode_escrever | empresas_de_escrita |
| 4 | colaboradores | escrita cria colaborador | INSERT | 0175_recorte_policies_cadastros_do_acervo.sql:44 | 0112_colaboradores.sql:151 | pode_escrever | empresas_de_escrita |
| 5 | filiais | admin insere | INSERT | 0177_recorte_policies_vocabulario.sql:105 | 0063_papeis_policies.sql:136 | e_admin | empresas_de_admin |
| 6 | import_logs | operador insere | INSERT | 0178_recorte_policies_registros_e_vinculos.sql:46 | 0031_import_logs.sql:49 (alter 0067:99) | e_admin | empresas_de_admin |
| 7 | itens | escrita cria item | INSERT | 0175_recorte_policies_cadastros_do_acervo.sql:59 | 0125_item_chave_e_regularizacao.sql:158 | pode_escrever | empresas_de_escrita |
| 8 | kits_modelos | admin insere | INSERT | 0177_recorte_policies_vocabulario.sql:86 | 0063_papeis_policies.sql:166 | e_admin | empresas_de_admin |
| 9 | motivos | admin insere | INSERT | 0177_recorte_policies_vocabulario.sql:67 | 0063_papeis_policies.sql:146 | e_admin | empresas_de_admin |
| 10 | relatorios_gerados | operador gera | INSERT | 0178_recorte_policies_registros_e_vinculos.sql:37 | 0010_relatorios_gerados.sql:23 (alter 0063:216, 0072:171) | pode_escrever | empresas_de_escrita |
| 11 | tipos_item | admin insere tipo | INSERT | 0177_recorte_policies_vocabulario.sql:52 | 0114_tipos_item.sql:98 | e_admin | empresas_de_admin |
| 12 | unidades_apelidos | admin insere apelido | INSERT | 0177_recorte_policies_vocabulario.sql:39 | 0139_vocabulario_import.sql:217 | e_admin | empresas_de_admin |
| 13 | colaboradores | admin atualiza colaborador | UPDATE | 0175_recorte_policies_cadastros_do_acervo.sql:48 | 0112_colaboradores.sql:155 | e_admin | empresas_de_admin (using e with check) |
| 14 | filiais | admin atualiza | UPDATE | 0177_recorte_policies_vocabulario.sql:109 | 0063_papeis_policies.sql:138 | e_admin | empresas_de_admin (using e with check) |
| 15 | itens | admin atualiza | UPDATE | 0175_recorte_policies_cadastros_do_acervo.sql:63 | 0063_papeis_policies.sql:158 | e_admin | empresas_de_admin (using e with check) |
| 16 | kits_modelos | admin atualiza | UPDATE | 0177_recorte_policies_vocabulario.sql:90 | 0063_papeis_policies.sql:168 | e_admin | empresas_de_admin (using e with check) |
| 17 | motivos | admin atualiza | UPDATE | 0177_recorte_policies_vocabulario.sql:71 | 0063_papeis_policies.sql:148 | e_admin | empresas_de_admin (using e with check) |
| 18 | pendencias_item | pendencias_item admin reabre | UPDATE | 0176_recorte_policies_movimento_do_acervo.sql:77 | 0103_reabrir_pendencia_item_admin.sql:113 (alter 0107:33) | e_admin | empresas_de_admin + par de `unidades_de_escrita()` + `status = 'resolvida'` |
| 19 | tipos_item | admin atualiza tipo | UPDATE | 0177_recorte_policies_vocabulario.sql:56 | 0114_tipos_item.sql:102 | e_admin | empresas_de_admin (using e with check) |
| 20 | filiais | admin apaga | DELETE | 0177_recorte_policies_vocabulario.sql:115 | 0063_papeis_policies.sql:140 | e_admin | empresas_de_admin |
| 21 | itens | admin apaga | DELETE | 0175_recorte_policies_cadastros_do_acervo.sql:69 | 0063_papeis_policies.sql:160 | e_admin | empresas_de_admin |
| 22 | kits_modelos | admin apaga | DELETE | 0177_recorte_policies_vocabulario.sql:96 | 0063_papeis_policies.sql:170 | e_admin | empresas_de_admin |
| 23 | motivos | admin apaga | DELETE | 0177_recorte_policies_vocabulario.sql:77 | 0063_papeis_policies.sql:150 | e_admin | empresas_de_admin |
| 24 | unidades_apelidos | admin apaga apelido | DELETE | 0177_recorte_policies_vocabulario.sql:43 | 0139_vocabulario_import.sql:221 | e_admin | empresas_de_admin |

Verificação: os 24 casam com a lista da ordem. Por cmd, 2 + 10 + 7 + 5 = 24. Por cargo, e_admin = 2 + 6 + 7 + 5 = 20; pode_escrever = 4 (linhas 3, 4, 7, 10).

Nenhum `drop policy` atinge essas 24. Os `drop policy` que existem nas migrations são `operador escreve`, `admin insere` em `itens` (0125:156, antes da 0125 criar `escrita cria item`) e `leitura operador` em 0012 e 0059, todos fora deste conjunto.

Exemplos de corpo (última versão, fonte: 0175:40-52, 0175:109-115, 0177:105-109):
- `alter policy "admin atualiza colaborador"`: `using ((select public.e_admin()) and empresa_id = any (array (select public.empresas_de_admin()))) with check (...)` (0175:48-52).
- `alter policy "operador anota"`: `with check ((select public.pode_escrever()) and empresa_id = any (array (select public.empresas_de_escrita())))` (0175:113-115).

---

## 2. Funções de `public` que chamam `e_admin()` / `pode_escrever()` no corpo

Resultado: nenhuma função vigente chama `e_admin()` ou `pode_escrever()`. Os chamadores só existem no histórico. Cada um tem última definição sem a chamada:

| função | chamadas (migration:linha) | última definição (arquivo:linha) | ainda chama? | drop |
|---|---|---|---|---|
| importar_ativos_substituir | 0064:133, 0080:48, 0094:49, 0131:686, 0132:425, 0140:424 (e_admin) | 0190_destrutivas_por_empresa.sql:1329 | não | nenhum |
| pode_escrever_termo | 0069:239 (e_admin) | 0197_termo_pela_empresa_da_linha.sql:26 | não | nenhum |
| exigir_gestao_de | 0074:72, 0132:103, 0158:190 (e_admin) | 0243_gestao_recusa_encerrado.sql:19 | não | nenhum |
| apagar_ativos_conflito_filiais | 0093:86, 0098:43, 0100:109, 0132:617, 0191:424 (e_admin) | 0199_contracao_backups_por_empresa.sql:508 | não | nenhum |

Funções-base, definição vigente, sem `drop function` depois:

| função | definição vigente (arquivo:linha) | corpo |
|---|---|---|
| e_admin | 0072_papel_dev_funcoes.sql:56 | `select coalesce(public.papel_atual() in ('admin','dev'), false)` |
| pode_escrever | 0072_papel_dev_funcoes.sql:100 | `select coalesce(public.papel_atual() in ('dev','admin','operador'), false)` |
| papel_atual | 0225_piso_e_conjuntos_da_plataforma.sql:29 | plataforma → `'dev'`; senão, cargo mais forte entre membros ativos com perfil não arquivado (ordem dev 0, admin 1, operador 2, outros 3), `limit 1`; senão NULL |
| empresas_de_admin | 0225_piso_e_conjuntos_da_plataforma.sql:109 | membros ativos com papel in (dev, admin), perfil não arquivado, ∪ todas as empresas se `e_plataforma()` |
| empresas_de_escrita | 0225_piso_e_conjuntos_da_plataforma.sql:85 | igual, com papel in (dev, admin, operador) |
| empresas_do_membro | 0225_piso_e_conjuntos_da_plataforma.sql:62 | membros ativos, perfil não arquivado, ∪ todas se plataforma |
| unidades_de_escrita | 0225_piso_e_conjuntos_da_plataforma.sql:133 | pares (empresa, filial) do acervo de escrita |
| e_plataforma | 0224_plataforma_sem_membership.sql:24 | linha em `plataforma_admins` e perfil não arquivado; nunca NULL |
| papel_na_empresa | 0185_cargo_por_empresa.sql:39 | cargo numa empresa informada (fonte da família por empresa) |

Nota: `papel_atual` foi recriada na 0188 (comentário em 0188:7 diz que `e_admin()`, `e_dev()` e `pode_escrever()` derivam dela) e reescrita na 0225. As bodies de `e_admin` e `pode_escrever` não mudaram desde a 0072.

---

## 3. Chamadas no app (`src/**`, fora de testes)

Não há chamada de RPC nem SQL a `e_admin`, `pode_escrever` ou `papel_atual` no código do app. A busca foi por literais (`'papel_atual'`, `"e_admin"` etc.) e por `e_admin()` / `pode_escrever()` / `papel_atual()` no texto. Quase tudo é comentário:

- `src/lib/supabase/rpc.ts:211`: entrada `papel_atual: { motivo, evidencia }` no mapa nominal de RPCs. É registro de tipo e evidência, não chamada.
- Comentários que citam as policies `e_admin()` / `pode_escrever()` (ficam verdadeiros até a F72B, depois ficam obsoletos): `src/lib/actions/admin.ts:66-68`, `colaboradores.ts:41-46, 67, 155`, `itens.ts:49, 556, 611, 637, 640, 691`, `kits.ts:18`, `tipos-item.ts:24`, `conflitos.ts:40`, `src/components/pendencias/mesa-conflitos.tsx:48`, `src/lib/queries/eventos-admin.ts:16`, `src/components/admin/usuarios/auditoria-tabela.tsx:16`, `src/components/dev/auditoria-painel.tsx:9`.
- Espelho TypeScript, sem chamada ao banco: `src/lib/auth/papeis.ts:91` (`podeEscrever`, espelha `pode_escrever()`) e `papeis.ts:103` (`eAdmin`, espelha `e_admin()`). `papeis.test.ts:134` confere o espelho. O módulo é importado por dezenas de arquivos.
- Testes que chamam RPC `papel_atual` (fora do escopo do app): `src/lib/supabase/linhas-tipos.test.ts:138` e `src/lib/queries/relatorios/fronteira-viewer.test.ts:279`.
- Família por empresa (a que o app usa de fato no cargo): `papel_na_empresa`, `e_admin_na`, `pode_escrever_na`, citados em `src/lib/auth/CLAUDE.md:165` e `src/lib/actions/senhas.ts:21`. Não é o alvo da F72B.

---

## 4. Equivalência que a F72B precisa provar

Notação: A = `e_admin()`; B = `empresa_id ∈ empresas_de_admin()`; C = `pode_escrever()`; D = `empresa_id ∈ empresas_de_escrita()`. Hoje a policy é A ∧ B (ou C ∧ D). Remover o piso é seguro se, e só se, **B ⇒ A** em todo estado (e **D ⇒ C**). A é função só de `auth.uid()` e do estado do banco, sem depender da linha, então a implicação basta para cada estado.

Premissas, com fonte:
- Cargo do piso: `papel_atual()` (0225:29) usa `m.ativo` e `p.excluido_em is null`. Plataforma recebe `dev` antes de olhar membership (0225:29, `e_plataforma()` primeiro). Entre memberships, pega o mais forte (dev < admin < operador < outros).
- Membro tirado: `update membros set ativo = false, encerrado_em = now()` (0245:61). Reativação: `ativo = true` (0245:165). Desativado e tirado caem no mesmo `m.ativo = false`.
- Perfil arquivado: `profiles.excluido_em is not null` (0073:107; 0225 usa `p.excluido_em is null`).
- Plataforma: `e_plataforma()` (0224:24) exige linha em `plataforma_admins` e perfil não arquivado; não usa membership (0224:11, 0224:41).
- `e_admin()` e `pode_escrever()` são `coalesce(..., false)` (0072:56, 0072:100), então nunca são NULL.

Caso a caso. Para cada caso, escreve-se o valor de A (ou C) e de B (ou D):

| caso | papel_atual() | B (empresas_de_admin) | A = e_admin() | B ⇒ A? |
|---|---|---|---|---|
| 1. admin ativo na empresa X, perfil ativo | min rank entre memberships ativos, inclui admin → admin ou dev | true para X | true | sim |
| 2. dev ativo em X | dev | true para X | true | sim |
| 3. admin em X e operador em Y | admin (cargo mais forte, não é por empresa) | true para X, false para Y | true para qualquer linha | sim (em Y, B é false) |
| 4. operador ativo só | operador | false | false | sim (vacuamente) |
| 5. consulta ativo só | consulta | false | false | sim |
| 6. membro desativado (`ativo = false`) | não conta, ou NULL se não houver outro | false | false | sim |
| 7. membro tirado (`ativo = false`, `encerrado_em`) | igual ao 6 | false | false | sim |
| 8. perfil arquivado (`excluido_em` não nulo) | NULL (membros excluídos pelo join) | false (join exclui) | false | sim |
| 9. plataforma sem membership, perfil ativo | `dev` (ramo `e_plataforma`) | true para toda empresa | true | sim |
| 10. plataforma com membership ativo em X | `dev` (primeiro ramo) | true para toda empresa | true | sim |
| 11. plataforma arquivada | e_plataforma = false (0224:24) | false | false | sim |
| 12. sem sessão (`auth.uid()` nulo) | NULL | vazio | false | sim |

Para C ⇒ D: o argumento é o mesmo, trocando o conjunto `{dev, admin}` por `{dev, admin, operador}`. Só mudam os casos 4 e 5: operador com D true, C true; consulta com D false.

Conclusão: nos 12 casos, B ⇒ A e D ⇒ C. Remover `e_admin()` das 20 policies de cargo admin e `pode_escrever()` das 4 policies de escrita deixa cada linha com a mesma decisão. A decisão da policy não muda.

Ressalva de método: é prova lógica pelos corpos dos arquivos, não verificação no banco. A F72B deve confirmar por ensaio: rodar os 24 pares (estado × linha) antes e depois, ou com a mesa PGlite do projeto, se ela estiver disponível. A memória do projeto avisa que a mesa não replica tudo (ICU, `pg_locks`, md5 de prosrc).

Ponto de atenção: `papel_atual()` não é por empresa. O cargo "mais forte" pode vir de outra empresa (caso 3). A conjunção com B resolve isso na policy atual e continua resolvendo sem A, porque B já é por empresa.

---

## 5. Perguntas para o Johnny (F72B)

1. Apagar `e_admin()` e `pode_escrever()` na F72B, ou só deixar de usá-las em policy? Depois da F72B, nenhuma função nem policy as chama (medido, seção 2). O espelho TS (`papeis.ts`) não depende delas no banco.
2. `papel_atual()`: manter para o app? Depois da F72 e da F72B, o único uso no banco seria o piso de policy, que sai. No app, aparece só como entrada de mapa (`rpc.ts:211`) e em dois testes (`linhas-tipos.test.ts:138`, `fronteira-viewer.test.ts:279`). Apagar exige mexer nesses dois testes e na entrada de mapa.
3. Os comentários que citam policies `e_admin()` / `pode_escrever()` (lista da seção 3) são atualizados na F72B ou numa fase de docs?
4. O argumento lógico da seção 4 basta como evidência para a F72B, ou a ordem exige ensaio em banco antes do apply?
5. Confirmar que não existe arquivamento de empresa (só de perfil). A busca por `arquivad` nas migrations achou só perfil e conta. Se existir, a linha 8 da tabela muda.

PENDÊNCIA: conferir o prosrc vivo das 24 policies e das 4 funções-base no catálogo de produção, contra as migrations citadas acima. Não foi feito aqui.

---

Arquivo gerado a partir de leitura de repositório (10/12/2026). Nenhum banco consultado, nenhum `.env*` lido, nenhum outro arquivo do repositório editado.
