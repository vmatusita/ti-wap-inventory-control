# F72 — Censo das travas que citam `papel_atual`

Data da medição: 10/12/2026. Branch `f72-revogacao-do-piso-de-leitura`. Somente leitura do repositório; nenhum banco consultado.

Classes usadas:
- **PISO-NA-POLICY**: a linha depende de o piso `papel_atual() is not null` estar na policy de SELECT de uma das 19 tabelas.
- **FUNCAO**: fala da função `papel_atual()` (chamada, corpo, valor devolvido, lista de funções, grants) e não depende da policy. A F72 não muda função.
- **OUTRO-PISO**: piso de cargo fora das 19 (hoje, `profiles` e os roteiros de `ledger`) ou piso de Storage.

Convenção deste censo: "Destino" diz o que a linha vira na F72. "fica" = não muda. "reescrever" = o texto ou a asserção precisa de nova redação. "história" = vira comentário datado.

## 1. Tabela-resumo

### 1.1 `supabase/tests/*.sql` (138 ocorrências em 27 arquivos; confere com `grep -c`)

| Arquivo | Total | PISO-NA-POLICY | FUNCAO | OUTRO-PISO |
|---|---:|---:|---:|---:|
| asof_desempate.sql | 1 | 1 | 0 | 0 |
| cargo_dev.sql | 9 | 1 | 8 | 0 |
| cargo_equivalencia.sql | 19 | 2 | 17 | 0 |
| cargo_por_empresa.sql | 24 | 9 | 15 | 0 |
| catalogo_policies.sql | 20 | 18 | 0 | 2 |
| catalogo_secdef.sql | 7 | 2 | 5 | 0 |
| definer_sem_tenant.sql | 2 | 0 | 2 | 0 |
| f34_triagem_reserva.sql | 1 | 1 | 0 | 0 |
| f62_rollback.sql | 8 | 0 | 8 | 0 |
| f69b_rollback.sql | 6 | 0 | 6 | 0 |
| import_fora_da_unidade.sql | 1 | 0 | 1 | 0 |
| import_substituir.sql | 1 | 1 | 0 | 0 |
| integridade_alarme.sql | 1 | 0 | 1 | 0 |
| integridade_tenant.sql | 2 | 0 | 2 | 0 |
| isolamento_tenant.sql | 10 | 0 | 10 | 0 |
| itens_extra.sql | 1 | 1 | 0 | 0 |
| itens_quantidade.sql | 1 | 1 | 0 | 0 |
| ledger_de_migracoes.sql | 3 | 0 | 1 | 2 |
| manutencao_fornecedor.sql | 1 | 1 | 0 | 0 |
| maquina_estados.sql | 1 | 1 | 0 | 0 |
| papeis_rls.sql | 7 | 0 | 7 | 0 |
| pendencias_item.sql | 1 | 1 | 0 | 0 |
| plataforma_sem_membership.sql | 7 | 0 | 7 | 0 |
| storage_termo.sql | 1 | 0 | 0 | 1 |
| transferencia_item.sql | 1 | 0 | 1 | 0 |
| transicoes_extra.sql | 1 | 1 | 0 | 0 |
| troca.sql | 1 | 1 | 0 | 0 |
| **Total** | **138** | **42** | **91** | **5** |

Soma conferida: 42 + 91 + 5 = 138.

### 1.2 `scripts/db/mutacoes.mjs` (31 ocorrências; confere com `grep -c`)

| Classe | Linhas | Quantidade |
|---|---|---:|
| PISO-NA-POLICY | 191, 194, 1810, 1838, 1854, 1905, 1922, 2607, 2774, 2860, 2958, 3141, 3157, 3847, 4549 | 15 |
| FUNCAO | 1198, 1276, 1277, 1279, 1658, 2496, 2592, 2594, 2599, 2609, 2614, 2622, 4551, 4556 | 14 |
| OUTRO-PISO | 1230, 1938 | 2 |
| **Total** | | **31** |

Outros arquivos de `scripts/db/` com a expressão (fora do escopo pedido, contados só para completude): `corpo-vigente.mjs` 2, `corpo-vigente.test.mts` 1, `diff-tipos.test.mts` 6, `mutacoes.test.mts` 1, `predicado-policies.test.mts` 2. Soma 12. Total de `scripts/db/`: 43.

## 2. `supabase/tests/`, linha a linha

### asof_desempate.sql (1)
- L159 — PISO-NA-POLICY. Comentário: o filtro "podia cair num perfil DESATIVADO (`papel_atual()` devolve null para ele)". Hoje afirma que o piso da policy barra o desativado. Depois da F72 a barreira é `empresas_do_membro()` (`m.ativo`). Destino: reescrever a razão para o recorte.

### cargo_dev.sql (9)
- L57 — PISO-NA-POLICY. "a plataforma opera como dev (o piso `papel_atual()` e os conjuntos da 0225)". Destino: reescrever. A plataforma passa a ler pelo ramo `e_plataforma()` de `empresas_do_membro()`, não pelo piso das 19.
- L248, L250 — FUNCAO. `select public.papel_atual()` e a mensagem "1z papel_atual()=dev". Fica.
- L563 — FUNCAO (classificação pela linha; o contexto não foi aberto). PENDÊNCIA: confirmar se a frase "`papel_atual()` lê." descreve policy ou função.
- L957, L963 — FUNCAO. "o apagado não lê mais nada (papel_atual() devolve NULL por causa de excluido_em)" e a chamada que confere o NULL. Fica.
- L1087, L1089, L1092 — FUNCAO. Chamada e mensagens "papel_atual()=consulta" e "alguém ainda lê a coluna congelada". Fica.

### cargo_equivalencia.sql (19)
- L11 — FUNCAO. Cabeçalho: "1 — papel_atual()" como célula da grade. Fica.
- L17 — PISO-NA-POLICY. "junto do PISO que fica (`papel_atual()` = o cargo mais forte...)". Hoje diz que o piso fica. Destino: reescrever. O piso sai das 19; a função continua e a grade continua a medi-la.
- L25 — PISO-NA-POLICY. "a plataforma opera como dev pelo piso". Destino: reescrever como em cargo_dev L57.
- L38, L40, L48 — FUNCAO. Cópia `0073` (papel_atual) e "corpo novo de papel_atual() sem o excluido_em". Fica.
- L64, L96 — FUNCAO. `pg_temp.papel_atual_f61()` (cópia antiga) e sua chamada. Fica.
- L326, L328, L331 — FUNCAO. Grade: antigo × vivo de `papel_atual()`. Fica.
- L341–L345 (5 linhas) — FUNCAO. Grade das composições com `papel_atual_f61()`. Fica.
- L392, L401 — FUNCAO. Grade `papel_atual`. Fica.
- L523 — FUNCAO. Rótulo "o piso papel_atual(): antigo = vivo em toda a grade". Fica (a label é de função).

### cargo_por_empresa.sql (24)
- L12 — FUNCAO. Cabeçalho P: primitivas, e "o PISO (`papel_atual()`) como 'o cargo mais forte'" (0188). Fica.
- L15 — PISO-NA-POLICY. Trava Q(a)/(b): "nenhum corpo de função chama o cargo SEM empresa ... fora da própria família", e "toda policy ... o cita o tem na CONJUNÇÃO DE CIMA com o recorte do MESMO cargo". Destino: reescrever a parte (b). Após F72, a parte (b) passa a exigir o par só para policies que ainda citam o piso (profiles, OUTRO-PISO).
- L17 — PISO-NA-POLICY. Par `papel_atual ↔ empresas_do_membro`. Destino: reescrever (ver L219).
- L30 — FUNCAO. Células P6: `papel_atual()` = 'dev', plataforma arquivada = ∅. Fica.
- L99 — PISO-NA-POLICY. Comentário de `f67_piso_sem_par`: "o piso é a CHAMADA sem argumento ... na conjunção de cima". Destino: reescrever (a definição vale só para policies remanescentes).
- L106 — PISO-NA-POLICY. Regex `\m(papel_atual|e_admin|e_dev|pode_escrever)\(\)` aplicada a expressões de policy. Destino: fica como ferramenta; o universo de policies que ela examina muda.
- L124 — PISO-NA-POLICY. Regex do termo puro dentro de policy. Destino: fica.
- L127 — PISO-NA-POLICY. `regexp_match` do piso dentro da policy. Destino: fica.
- L135 — PISO-NA-POLICY. Mapa `when 'papel_atual' then empresas_do_membro`. Destino: fica (mapeamento para o par; o par continua existindo).
- L216 — PISO-NA-POLICY. `k_familia_piso = array['papel_atual','e_admin','pode_escrever']`. Ponto de decisão F72: a família é usada tanto pela Q(a) (corpos de função) quanto pela Q(b) (policies). Ver seção 4.
- L219 — PISO-NA-POLICY. `papel_atual:empresas_do_membro` em `k_pares`, par da tabela-verdade. Destino: fica para e_admin/pode_escrever; a entrada de papel_atual só se mantém se ainda houver policy que cite o piso (profiles, ver seção 4).
- L372, L373, L374, L375, L378, L379, L382, L383 — FUNCAO. Células P6 (`public.papel_atual()` por pessoa). Fica.
- L442 — FUNCAO. Rótulo P6 "o piso papel_atual() é o cargo mais forte". Fica (é a função).
- L451, L454 — FUNCAO. `count(*) filter (... pg_temp.sql_so_codigo(p.prosrc) ~ ...)`: varre corpos de função. Fica.
- L460 — FUNCAO. Rótulo Qa: nenhum corpo de função chama o cargo sem empresa. Fica.
- L497 — FUNCAO (contexto não aberto; o padrão é `p.prosrc`, portanto corpo de função). PENDÊNCIA: confirmar.

### catalogo_policies.sql (20)
- L254 — PISO-NA-POLICY. Lista de funções que podem aparecer em policy (`pode_escrever_termo`, `pode_escrever`, `papel_atual`). Destino: reescrever a lista (papel_atual sai da lista de policies, se não restar nenhuma).
- L262 — PISO-NA-POLICY. Doutrina "papel_atual → empresas_do_membro (a leitura pelo piso...)". Destino: reescrever como história ou remover.
- L267 — PISO-NA-POLICY. Par `papel_atual:empresas_do_membro` na lista de pares. Destino: reescrever (ver seção 4).
- L399 — PISO-NA-POLICY. "`(select public.papel_atual()) is not null`, e ele está EXATAMENTE nestas 20". Destino: reescrever o número. Hoje são 20 policies com piso; inferência: 19 das listadas + `profiles`. PENDÊNCIA: confirmar a contagem em `k_piso_papel`.
- L405, L407, L408 — PISO-NA-POLICY. Comparação por `ilike '%papel_atual%'` e forma `((SELECT papel_atual() AS papel_atual) IS NOT NULL)`. Fica para a forma residual; a regra continua válida.
- L432 — PISO-NA-POLICY. "Sem piso `papel_atual` e sem a legada" (leitura de perfis). Fica (já é verdade para as tabelas de colegas).
- L436 — PISO-NA-POLICY. "que uma delas afrouxar para `papel_atual()` (que é MAIS permissivo) reprove". Fica como princípio.
- L458 — PISO-NA-POLICY. "a policy 'termos leitura operador' deixou de citar `papel_atual`" (cosmética). Fica (história).
- L463 — PISO-NA-POLICY. Lista de nomes de função (`papel_atual`, `e_admin`, `e_dev`, `pode_escrever`, ...) vetados em policy. Destino: fica.
- L789, L790 — OUTRO-PISO. Comentário: `profiles` tem policy que chama `papel_atual()`, e `papel_atual()` lê `profiles`. `profiles` não está entre as 19; o piso dele fica na F72. Fica.
- L853 — PISO-NA-POLICY. "6 — O PISO papel_atual() ESTÁ EXATAMENTE ONDE ESTÁ HOJE". Destino: reescrever a asserção 6 (ver seção 4).
- L865 — PISO-NA-POLICY. `coalesce(p.qual,'') ilike '%papel_atual%'` na asserção 6a. Destino: reescrever a lista `k_piso_papel` (ver seção 4).
- L868 — PISO-NA-POLICY. Rótulo 6a "o piso papel_atual() continua nas N policies". Destino: reescrever o número.
- L900 — PISO-NA-POLICY. "leem por perfis_de_colegas, sem o piso papel_atual e sem a legada". Fica (hoje já verdadeiro).
- L914 — PISO-NA-POLICY. Rótulo da mesma asserção. Fica.
- L928 — PISO-NA-POLICY. `ilike '%papel_atual%'` como verificação de ausência. Fica.
- L946 — PISO-NA-POLICY. Comentário 6c: "uma tabela NOVA, com policy de SELECT citando papel_atual()". Fica (é a regra da 6c; a lista muda).

### catalogo_secdef.sql (7)
- L75, L77 — FUNCAO. Comentário e lista de definer que chamam `papel_atual()`. Fica.
- L79 — FUNCAO. Lista de funções definer (`papel_atual`, `e_admin`, ...). Fica.
- L100, L101 — FUNCAO. Ciclo do dono: `papel_atual()` lê `profiles`, cuja policy chama `papel_atual()`. Fica. Observação: a policy de `profiles` continua com piso (ver OUTRO-PISO em catalogo_policies L789).
- L159 — PISO-NA-POLICY. "`papel_atual() is not null` (o piso de leitura da 0070/0073...)". Destino: reescrever como história datada.
- L176 — PISO-NA-POLICY. "`papel_atual() is not null`... É o que `scripts/smoke/deriva-migrations.mjs`" (texto esperado de policy). Destino: reescrever a expectativa para as 19 (PENDÊNCIA: o smoke `deriva-migrations.mjs` não foi aberto).

### definer_sem_tenant.sql (2)
- L118 — FUNCAO. "antes decidia por `papel_atual()` (a ponte da F62)" (história de `pode_escrever_filial`). Fica.
- L215 — FUNCAO. "cargo SEM empresa (papel_atual(), e_admin(), ...) NÃO ..." (trava de função). Fica.

### f34_triagem_reserva.sql (1)
- L45 — PISO-NA-POLICY. "filtro podia cair num perfil DESATIVADO (`papel_atual()` devolve null para ele". Destino: reescrever a razão (recorte `m.ativo`).

### f62_rollback.sql (8)
- L19, L26, L47, L61, L71, L85, L218, L273 — FUNCAO. Rollback da F62: corpos de `papel_atual()`, impressão de acesso, e a asserção de `from public.profiles` no corpo. Fica (a F72 não muda função; o rollback da F72, se existir, tem de ser escrito à parte).

### f69b_rollback.sql (6)
- L16, L30, L124, L131, L420, L469 — FUNCAO. `e_plataforma()`/`papel_atual()` dão true/dev e a sonda por perfil. Fica.

### import_fora_da_unidade.sql (1)
- L55 — FUNCAO. `pode_escrever_filial` "lê `papel_atual()` via `auth.uid()`". Fica.

### import_substituir.sql (1)
- L144 — PISO-NA-POLICY. Filtro "podia cair num perfil DESATIVADO (papel_atual() devolve null". Destino: reescrever a razão.

### integridade_alarme.sql (1)
- L996 — FUNCAO. "42501 — da guarda interna (`papel_atual() is null`)" dentro de `checagens_integridade_resumo`. É guarda de função, não de policy. Fica.

### integridade_tenant.sql (2)
- L589, L644 — FUNCAO. Listas de nomes de função (`'papel_atual', 'e_dev', ...`). Fica. PENDÊNCIA: contexto da lista não aberto.

### isolamento_tenant.sql (10)
- L37 — FUNCAO. Cabeçalho histórico da ponte `papel_atual()`. Destino: história.
- L772, L777 — FUNCAO. Grade A↔B com `coalesce(public.papel_atual()::text...)`. Fica.
- L812, L815, L824, L828, L835 — FUNCAO. Caso 9g: piso determinístico para quem tem duas memberships (valor da função). Fica; a palavra "piso" pode ser trocada por "função" na reescrita.
- L1051 — FUNCAO. Recursão de `papel_atual()` (definer do mesmo dono). Fica.
- L1076 — FUNCAO. Captura de `papel_atual()`. Fica.

### itens_extra.sql (1)
- L51 — PISO-NA-POLICY. Filtro com perfil desativado. Destino: reescrever a razão.

### itens_quantidade.sql (1)
- L67 — PISO-NA-POLICY. Mesma razão. Destino: reescrever.

### ledger_de_migracoes.sql (3)
- L9 — OUTRO-PISO. "qualquer logado ATIVO (`papel_atual() is not null`), não só o cargo dev". Ledger não está nas 19. Fica. PENDÊNCIA: contexto não aberto.
- L15 — FUNCAO. "DENTRO da função (42501, raise exception) — papel_atual() também é". Fica.
- L67 — OUTRO-PISO. "`papel_atual() is not null`, não um cargo específico". Fica. PENDÊNCIA: contexto não aberto.

### manutencao_fornecedor.sql (1)
- L35 — PISO-NA-POLICY. Mesma razão de asof L159. Destino: reescrever.

### maquina_estados.sql (1)
- L38 — PISO-NA-POLICY. Mesma razão. Destino: reescrever.

### papeis_rls.sql (7)
- L328, L330, L333 — FUNCAO. `papel_atual() = consulta`. Fica.
- L348 — FUNCAO. Recursão: "passou a chamar `papel_atual()`, que LÊ `profiles`". Fica.
- L1017, L1018, L1021 — FUNCAO. Asserção 4a: `papel_atual()` é NULL para perfil desativado. Fica. Observação: a 4d (leitura de ativos pelo desativado) é comportamental e não cita o texto da função; é ela que a mutação 191 derruba.

### pendencias_item.sql (1)
- L31 — PISO-NA-POLICY. Mesma razão. Destino: reescrever.

### plataforma_sem_membership.sql (7)
- L7 — FUNCAO. Cabeçalho P2: a plataforma é dev via `papel_atual`. Fica.
- L194, L195, L197 — FUNCAO. `papel_atual() = 'dev'` (P2d). Fica. Observação: a mensagem diz "o piso", palavra a trocar por "função".
- L763, L790 — FUNCAO. Campo `'papel', public.papel_atual()` na expansão. Fica.
- L799 — FUNCAO. Rótulo P11c. Fica.

### storage_termo.sql (1)
- L266 — OUTRO-PISO (Storage). "a função devolve false por `papel_atual()` nulo". Fica. PENDÊNCIA: contexto não aberto.

### transferencia_item.sql (1)
- L17 — FUNCAO. Sem claims, `papel_atual()` é NULL. Fica.

### transicoes_extra.sql (1)
- L47 — PISO-NA-POLICY. Mesma razão. Destino: reescrever.

### troca.sql (1)
- L40 — PISO-NA-POLICY. Mesma razão. Destino: reescrever.

## 3. `scripts/db/mutacoes.mjs`, mutação a mutação

Como uma mutação é definida: cada item do array tem `id`, `roteiro`, `classe`, `derruba` (rótulos de asserção do roteiro), `sql` (o que muda no banco) e `prova` (SQL que confirma que a mutação pegou). `alter policy` substitui o texto inteiro da policy; `mutarFuncao`/`mutarFuncaoSemReplace` exigem um trecho âncora no corpo vivo da função (`corpo-vigente.mjs`). O motor sai com 1 quando o roteiro fica vermelho, e isso é sucesso (`scripts/db/CLAUDE.md`).

Regra geral para a F72: nenhuma mutação deixa de se aplicar. As `alter policy` trocam o texto inteiro, e as âncoras de `mutarFuncao` são de funções, que a F72 não muda. O que muda é o que a mutação quer dizer e, em alguns casos, se a detecção continua pelo mesmo rótulo.

| Linha | id | Roteiro / derruba | Muta | Classe | Efeito da F72 |
|---|---|---|---|---|---|
| 191 (porque) | rls-piso-de-leitura-aberto-em-ativos | papeis_rls.sql / 4d | policy de ativos → `using (true)` | PISO-NA-POLICY | Continua aplicando (troca o texto inteiro) e detectável pela 4d (comportamental: desativado lê ativos). Reescrever o porque ("o piso ... afrouxado" vira "o recorte ... afrouxado"). |
| 194 (prova) | idem | idem | prova `not like '%papel_atual%'` | PISO-NA-POLICY | A prova continua verdadeira após a mutação (qual = `true`). Fica. |
| 1198 | catalogo-force-row-level-security-ligado | catalogo_policies.sql / 4-bis | FORCE RLS em motivos | FUNCAO | Fica. |
| 1230 | catalogo-storage-decide-so-por-bucket | catalogo_policies.sql / 7 | policy de storage.objects → só bucket | OUTRO-PISO (Storage) | Fica. |
| 1276 | catalogo-security-definer-executavel-por-anon | catalogo_secdef.sql / 4a | grant de execute para anon em `papel_atual()` | FUNCAO | Fica. |
| 1277 | idem | idem | grant (sql) | FUNCAO | Fica (a função existe). |
| 1279 | idem | idem | prova has_function_privilege | FUNCAO | Fica. |
| 1658 | (comentário F55) | integridade_alarme.sql | guarda `papel_atual() is not null` em `checagens_integridade_resumo` | FUNCAO | Comentário; fica. |
| 1810 | (comentário F59) | catalogo_policies.sql | "o piso papel_atual() fica" | PISO-NA-POLICY | Reescrever: a frase deixa de valer para motivos, ativos, kits_modelos e itens. |
| 1838 | doutrina-arvore-com-no-que-o-analisador-nao-le | catalogo_policies.sql / 10c | motivos: piso + count(*) | PISO-NA-POLICY | Continua aplicando (texto inteiro) e a detecção é pelo nó count(*), não pelo piso. Mutação passa a REINTRODUZIR o piso em motivos. Reescrever ou tirar o piso da sql. PENDÊNCIA: confirmar 10c na mesa. |
| 1854 | doutrina-leitura-passa-a-linha-para-funcao | catalogo_policies.sql / 11a | ativos: piso + pode_escrever_filial(filial_id) | PISO-NA-POLICY | Igual à anterior (detecção por 11a). Reintroduz piso. |
| 1905 | doutrina-subselect-le-tabela | catalogo_policies.sql / 13a | kits_modelos: piso + exists em operador_filiais | PISO-NA-POLICY | Igual (detecção por 13a). Reintroduz piso. |
| 1922 | doutrina-subselect-olha-a-linha | catalogo_policies.sql / 13b | itens: piso + select itens.id | PISO-NA-POLICY | Igual (detecção por 13b). Reintroduz piso. |
| 1938 | doutrina-array-sobre-funcao-que-nao-devolve-conjunto | catalogo_policies.sql / 14 | profiles: piso + array(select auth.uid()) | OUTRO-PISO | profiles não é das 19: o piso continua e a mutação aplica como hoje. |
| 2496 | (comentário F62) | catalogo_policies / isolamento | cabeçalho "a ponte de papel_atual" | FUNCAO | Fica. |
| 2592 | f62-ponte-esquece-arquivado | cargo_equivalencia.sql / 1, 2 | corpo de `papel_atual()` sem excluido_em | FUNCAO | Fica (a grade lê a função). Trocar "o piso ... esquece" por "a função ... esquece". |
| 2594 | idem | idem | mutarFuncao sobre `papel_atual()` | FUNCAO | Fica. |
| 2599 | idem | idem | prova provaMarca | FUNCAO | Fica. |
| 2607 | f62-ponte-esquece-inativo | cargo_equivalencia.sql / 1, 2 | corpo de `papel_atual()` sem `m.ativo` | PISO-NA-POLICY (texto) | A mutação aplica e continua detectável pelas células 1 e 2 (leem a função). Mas o porque diz que o desativado continua com "leitura e escrita" pelo piso, e isso deixa de ser verdade para as 19. Reescrever o porque: a leitura das 19 passa a ser barrada por `empresas_do_membro()` (f62-empresas-do-membro-esquece-ativo, 9e). |
| 2609 | idem | idem | mutarFuncao | FUNCAO | Fica. |
| 2614 | idem | idem | prova | FUNCAO | Fica. |
| 2622 | f62-ponte-responde-pela-empresa-errada | cargo_equivalencia.sql / 1, 2, 5 | `papel_na_empresa` com `<>` | FUNCAO | Fica (mutarFuncaoSemReplace sobre `papel_na_empresa(uuid)`, não sobre `papel_atual`). |
| 2774 | f62-membros-com-force-rls | catalogo_policies.sql / 4-bis | FORCE RLS em membros | PISO-NA-POLICY (texto) | Aplica e detectável pelo 4-bis (confere relforcerowsecurity). O porque diz que a policy de membros chama `papel_atual()`: depois da F72 ela chama `empresas_do_membro()`, que também lê membros como dono. Reescrever a frase. |
| 2860 | f63-lote1-sem-coluna | catalogo_policies.sql / 15b | anotacoes: restaura piso e drop column empresa_id | PISO-NA-POLICY | Aplica (texto inteiro). Reintroduz o piso em anotacoes. Comentário "volta ao texto de antes dela" fica datado. Detecção pelo 15b não depende do piso. |
| 2958 | f64-lote2-sem-coluna | catalogo_policies.sql / 15e, 15f | import_termos_estado: restaura piso e drop column | PISO-NA-POLICY | Igual à anterior. |
| 3141 | f66-termo-sai-da-leitura | isolamento_tenant.sql / 10a | ativos: troca recorte por piso | PISO-NA-POLICY | Aplica. Detectável pelo 10a. Depois da F72 a mutação RE-ADICIONA o piso (era o texto pré-F66). Reescrever o porque ("volta ao piso sozinho"). |
| 3157 | f66-termo-em-or | catalogo_policies.sql / 16a | motivos: piso OR recorte | PISO-NA-POLICY | Aplica. Detectável pelo 16a (o OR). Reescrever o porque (hoje descreve o termo "em OR com o piso"). |
| 3847 | f67b-realtime-select-sem-recorte | catalogo_policies.sql / 9d | anotacoes: só piso | PISO-NA-POLICY | Aplica. Detectável pelo 9d. Reescrever o porque: a leitura perde o recorte e fica com o piso, que a F72 retirou. |
| 4549 | f69b-piso-sem-ramo-da-plataforma (porque) | plataforma_sem_membership.sql / P2d | papel_atual() sem ramo da plataforma | PISO-NA-POLICY (texto) | A mutação aplica. Detectável pelo P2d (chama a função direto). O porque diz "nenhuma policy de leitura a deixa passar", que deixa de ser verdade: as 19 não passam pelo piso, e a plataforma continua a ler pelo ramo de `empresas_do_membro()`. Reescrever o porque. Depois da F72, a mutação só afeta profiles, storage e funções que chamam o piso. |
| 4551 | idem | idem | mutarFuncao sobre `papel_atual()` | FUNCAO | Aplica (função intacta). Atenção: a regra da F72 manda manter o ramo `e_plataforma()` ao recriar a função (CLAUDE de supabase/). |
| 4556 | idem | idem | prova provaMarca | FUNCAO | Fica. |

Resposta direta à pergunta do item 2: nenhuma das 15 PISO-NA-POLICY deixa de se aplicar, porque nenhuma delas tem âncora de texto dentro de uma policy (as `alter policy` substituem a policy inteira e as âncoras de `mutarFuncao` são de funções). Nenhuma deixa de ser detectável pelo rótulo que derruba, desde que o rótulo seja comportamental (4d, 10a, 16a, 9d, 15b, 15e/f, 4-bis, 1/2, P2d) ou estrutural (10c, 11a, 13a, 13b). PENDÊNCIA: 10c, 11a, 13a, 13b, 14 e 16a dependem do roteiro `catalogo_policies.sql`, que não foi executado. Confirmar na mesa, depois da F72, que cada rótulo ainda acusa.

Único caso de perda real de sentido: 4549 (f69b-piso-sem-ramo): deixa de afetar as 19 policies. Continua detectável só pelo P2d.

## 4. Pontos de decisão para a F72 (achados do censo)

1. **Contagem da 6a/6c.** `catalogo_policies.sql` L399 e L853–L868 afirmam que o piso está em 20 policies (inferido: as 19 + `profiles`). Depois da F72, a lista `k_piso_papel` deve conter só `profiles`, e a 6c tem de continuar reprovando qualquer tabela nova com o piso. PENDÊNCIA: abrir `k_piso_papel` para confirmar.
2. **Família do piso (`cargo_por_empresa.sql` L216).** `k_familia_piso` serve a duas coisas: a Q(a) (nenhum corpo de função chama o cargo sem empresa, L460/L497) e a Q(b) (policies). A F72 não muda função, então a Q(a) segue valendo para `papel_atual`. A recomendação é separar: `papel_atual` sai do universo de policies, mas continua na checagem de corpos de função. Não remover sem decidir.
3. **Par `papel_atual:empresas_do_membro`** (L219 e catalogo_policies L267): hoje cobra o par em toda policy que cita o piso. Após a F72 só cobra em profiles, se o piso lá permanecer.
4. **Comentários datados.** Os trechos "leitura pelo piso" (catalogo_policies L262, L900, L914), "o piso fica" (mutacoes L1810), "volta ao texto de antes" (mutacoes L2860, L2958) e as razões de filtro de perfil desativado (13 arquivos, 1 linha cada) precisam de reescrita ou de virar história.
5. **Mutações 1838, 1854, 1905, 1922, 2860, 2958, 3141, 3157, 3847.** Hoje todas usam o piso dentro do texto da policy para isolar o rótulo alvo. Depois da F72 o piso não existe mais nas 19; ou se reintroduz o piso nas sql (mantendo o isolamento), ou se troca a conjunção pelo recorte. Decisão a tomar na F72.

## 5. Pendências declaradas

- Linhas com contexto não aberto (classificadas só pela linha): cargo_dev L563; cargo_por_empresa L497; integridade_tenant L589/L644; ledger_de_migracoes L9/L15/L67; storage_termo L266; catalogo_secdef L176 (smoke `deriva-migrations.mjs` não aberto).
- Nenhum banco foi consultado. Nenhuma contagem de policies no banco vivo foi feita.
- Fora do escopo pedido: os 12 hits em `scripts/db/` que não são `mutacoes.mjs` (`corpo-vigente.mjs`, `corpo-vigente.test.mts`, `diff-tipos.test.mts`, `mutacoes.test.mts`, `predicado-policies.test.mts`) não foram classificados linha a linha.
