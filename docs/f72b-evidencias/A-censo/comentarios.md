# F72B · Censo dos COMENTÁRIOS que citam `e_admin()`, `pode_escrever()`, `papel_atual()` ou o piso de cargo

Insumo da F72B (ordem em `docs/prompts/F72B-pisos-de-cargo-ultracode.md`, decisão 10/12-5). Só leitura: nenhum arquivo do app foi alterado.

## Método

- **Universo:** `src/**` excluindo `*.test.*` e `*.dom.test.*`, mais todos os `CLAUDE.md` aninhados (16 arquivos achados fora de `node_modules`, `.git` e `.claude`; 2 deles têm ocorrência: `src/lib/auth/CLAUDE.md` e `supabase/CLAUDE.md`).
- **Busca:** regex de palavra `\b(e_admin|pode_escrever|papel_atual)\b` (ripgrep via Grep, sem `-w`), e a busca sem distinção de maiúsculas para `piso[s]? (de|do) cargo`, `pisos de CARGO` e `cargo sem empresa`. A fronteira de palavra descarta `empresas_de_admin`, `e_admin_na`, `pode_escrever_na`, `pode_escrever_filial`, `pode_escrever_termo`, `pode_escrever_unidade` e `pode_escrever_arquivo_termo`. Conferido: nenhuma ocorrência do universo cita essas famílias.
- **Fora da contagem por desenho:**
  - 15 arquivos de teste (`*.test.ts`), 37 ocorrências. Não entram na tabela.
  - `src/lib/types/database.ts` é gerado: 3 ocorrências, contadas como CÓDIGO (gerado), não classificadas.
- **Classes:**
  - **H** — descreve o sistema de hoje como se as três funções ou o piso de cargo valessem agora (presente). Muda na F72B.
  - **X** — citação histórica datada (fase, migration ou data no passado). Fica.
  - **D** — duvidosa. Explicada na tabela detalhada.
  - **CÓDIGO** — token executável (ou gerado). Não é comentário.
- **Leitura de contexto:** cada ocorrência foi lida com as linhas vizinhas antes de classificar, para não confundir um comentário datado com uma descrição de hoje.
- **Fato já defasado antes da F72B (anotado, não alterado):**
  - `e_dev()` saiu na F67 (migration 0193), mas há comentários no presente que ainda a citam (`papeis.ts:10`, `queries/dev.ts:39`).
  - A F72 (0249–0253) já tirou o piso `papel_atual() is not null` das 19 policies de leitura. Comentários que ainda o descrevem no presente (`recorte-leitura.ts:20`, `queries/relatorios/recorte-filiais.ts:27`, `queries/dev.ts:47`) já estavam errados antes desta fase.

## Tabela-resumo por arquivo

| arquivo | H | X | D | código |
|---|---:|---:|---:|---:|
| src/app/(app)/admin/importar/page.tsx | 1 | 0 | 0 | 0 |
| src/app/(app)/admin/usuarios/page.tsx | 1 | 0 | 0 | 0 |
| src/app/(app)/dev/acoes-export.ts | 1 | 0 | 0 | 0 |
| src/components/admin/usuarios/auditoria-tabela.tsx | 1 | 0 | 0 | 0 |
| src/components/admin/usuarios/status-usuario-acoes.tsx | 1 | 0 | 0 | 0 |
| src/components/dev/auditoria-painel.tsx | 1 | 0 | 0 | 0 |
| src/components/movimentacoes/nova/checklist-faltantes.tsx | 1 | 0 | 0 | 0 |
| src/components/pendencias/mesa-conflitos.tsx | 1 | 0 | 0 | 0 |
| src/lib/actions/admin.ts | 2 | 0 | 0 | 0 |
| src/lib/actions/colaboradores.ts | 5 | 0 | 0 | 0 |
| src/lib/actions/compras.ts | 1 | 0 | 0 | 0 |
| src/lib/actions/conflitos.ts | 1 | 0 | 0 | 0 |
| src/lib/actions/dev.ts | 2 | 0 | 0 | 0 |
| src/lib/actions/exportar.ts | 1 | 0 | 0 | 0 |
| src/lib/actions/importar.ts | 3 | 0 | 0 | 0 |
| src/lib/actions/itens.ts | 6 | 0 | 0 | 0 |
| src/lib/actions/kits.ts | 1 | 0 | 0 | 0 |
| src/lib/actions/movimentacoes.ts | 1 | 0 | 0 | 0 |
| src/lib/actions/relatorios.ts | 1 | 0 | 0 | 0 |
| src/lib/actions/termos.ts | 1 | 0 | 0 | 0 |
| src/lib/actions/tipos-item.ts | 1 | 0 | 0 | 0 |
| src/lib/auth/CLAUDE.md | 2 | 3 | 0 | 0 |
| src/lib/auth/acesso.ts | 1 | 0 | 0 | 0 |
| src/lib/auth/papeis.ts | 5 | 1 | 1 | 0 |
| src/lib/auth/recorte-leitura.ts | 1 | 0 | 0 | 0 |
| src/lib/itens/chave.ts | 0 | 2 | 0 | 0 |
| src/lib/queries/dev.ts | 2 | 0 | 1 | 0 |
| src/lib/queries/eventos-admin.ts | 1 | 0 | 0 | 0 |
| src/lib/queries/relatorios/recorte-filiais.ts | 1 | 0 | 0 | 0 |
| src/lib/storage/copiar-antes-de-remover.ts | 1 | 0 | 0 | 0 |
| src/lib/supabase/rpc.ts | 1 | 0 | 0 | 1 |
| src/lib/types/database.ts (gerado) | 0 | 0 | 0 | 3 |
| supabase/CLAUDE.md | 5 | 0 | 0 | 0 |
| **TOTAL** | **54** | **6** | **2** | **4** (1 app + 3 gerado) |

Arquivos com ocorrência: 33 (31 em `src/**` sem o gerado, mais `src/lib/types/database.ts` e `supabase/CLAUDE.md`). Total de linhas: 66 (54 H + 6 X + 2 D + 4 código). Os 62 comentários classificados somam 54 + 6 + 2.

## Tabela detalhada

Trecho em até ~120 caracteres, só código e comentário. Nenhum dado de pessoa ou de empresa.

| # | arquivo:linha | tipo | classe | trecho | nota |
|---|---|---|---|---|---|
| 1 | src/app/(app)/admin/importar/page.tsx:44 | COMENTÁRIO | H | guarda `e_admin()` e a leitura de `import_logs` passou a exigir admin no RLS | |
| 2 | src/app/(app)/admin/usuarios/page.tsx:40 | COMENTÁRIO | H | `e_admin()`). Esta página não repete o gate — repete só o "tem sessão?" | |
| 3 | src/app/(app)/dev/acoes-export.ts:33 | COMENTÁRIO | H | `using (e_admin())`, e traz e-mails, mudanças de cargo e o que foi apagado por quem | |
| 4 | src/components/admin/usuarios/auditoria-tabela.tsx:16 | COMENTÁRIO | H | o RLS (`select ... using (e_admin())`) já garante que só admin recebe linha | |
| 5 | src/components/admin/usuarios/status-usuario-acoes.tsx:24 | COMENTÁRIO | H | escrita no REQUEST SEGUINTE (papel_atual() devolve NULL e as policies da 0063 fecham) | |
| 6 | src/components/dev/auditoria-painel.tsx:9 | COMENTÁRIO | H | Postgres já a fecha (`eventos_admin` só é legível por `e_admin()`) | |
| 7 | src/components/movimentacoes/nova/checklist-faltantes.tsx:248 | COMENTÁRIO | H | (`exigirPapel(…, 'operador')` + a policy `pode_escrever()`), que | policy presente |
| 8 | src/components/pendencias/mesa-conflitos.tsx:48 | COMENTÁRIO | H | segurança é a RPC (migration 0093), que confere `e_admin()` por dentro | |
| 9 | src/lib/actions/admin.ts:66 | COMENTÁRIO | H | (`papel_atual()`), então a mensagem amigável e a recusa do Postgres nunca divergem | |
| 10 | src/lib/actions/admin.ts:68 | COMENTÁRIO | H | A trava de verdade são as policies `e_admin()` da migration 0063 (filiais, motivos) e o | "é" presente |
| 11 | src/lib/actions/colaboradores.ts:41 | COMENTÁRIO | H | o espelho exato de `pode_escrever()` no banco. Tem de ser assim: quem cria o | |
| 12 | src/lib/actions/colaboradores.ts:45 | COMENTÁRIO | H | A policy da 0112 diz o mesmo: INSERT por `pode_escrever()`, UPDATE | |
| 13 | src/lib/actions/colaboradores.ts:46 | COMENTÁRIO | H | por `e_admin()`. | continuação da 12 |
| 14 | src/lib/actions/colaboradores.ts:67 | COMENTÁRIO | H | reativá-lo (a policy de UPDATE da 0112 é `e_admin()`; o operador só INSERE) | |
| 15 | src/lib/actions/colaboradores.ts:155 | COMENTÁRIO | H | A policy de UPDATE da 0112 é `e_admin()`, e esta action roda sob | |
| 16 | src/lib/actions/compras.ts:209 | COMENTÁRIO | H | NÃO atende é o perfil DESATIVADO (`papel_atual()` devolve NULL) — que não deve | |
| 17 | src/lib/actions/conflitos.ts:40 | COMENTÁRIO | H | `apagar_ativos_conflito_filiais` (migration 0093), que confere `e_admin()` por dentro, | |
| 18 | src/lib/actions/dev.ts:130 | COMENTÁRIO | H | A partir daqui `papel_atual()` devolve NULL e a pessoa não lê nem escreve mais nada | descreve sequência atual |
| 19 | src/lib/actions/dev.ts:225 | COMENTÁRIO | H | o login não passa mais por `papel_atual()` para autenticar (só para autorizar) | presente com "mais" |
| 20 | src/lib/actions/exportar.ts:115 | COMENTÁRIO | H | está em quem NÃO atende: o perfil DESATIVADO (`papel_atual()` devolve NULL para | |
| 21 | src/lib/actions/importar.ts:79 | COMENTÁRIO | H | A trava dura mora na RPC (guarda `e_admin()` interna, migration 0064, obrigatória | guarda interna de RPC |
| 22 | src/lib/actions/importar.ts:83 | COMENTÁRIO | H | signed URL do backup (`urlBackup` lê `import_logs`, cuja LEITURA a 0063 já restringiu a `e_admin()` | "já restringiu" com cite 0063; leitura presente |
| 23 | src/lib/actions/importar.ts:115 | COMENTÁRIO | H | · `42501` — recusa de permissão (`e_admin()`/`pode_escrever_filial()` por dentro) | |
| 24 | src/lib/actions/itens.ts:49 | COMENTÁRIO | H | com `e_admin()`, `lancamentos_item` com `pode_escrever_filial(filial_id)` | lista de policies no presente |
| 25 | src/lib/actions/itens.ts:556 | COMENTÁRIO | H | reativá-lo (UPDATE de `itens` é `e_admin()`). O item é devolvido SELECIONADO | |
| 26 | src/lib/actions/itens.ts:611 | COMENTÁRIO | H | tabela `itens` é global e a policy da 0063 é `e_admin()`. Consequência prática que a | |
| 27 | src/lib/actions/itens.ts:637 | COMENTÁRIO | H | · policy "escrita cria item" com `pode_escrever()` (migration 0125); | |
| 28 | src/lib/actions/itens.ts:640 | COMENTÁRIO | H | Editar, desativar e apagar item continuam `e_admin()` — igualzinho a colaborador | "continuam" presente |
| 29 | src/lib/actions/itens.ts:691 | COMENTÁRIO | H | e UPDATE de `itens` é `e_admin()` — para | |
| 30 | src/lib/actions/kits.ts:18 | COMENTÁRIO | H | 0063 (`kits_modelos` escreve com `e_admin()`). O Operador continua APLICANDO kits no | |
| 31 | src/lib/actions/movimentacoes.ts:959 | COMENTÁRIO | H | atende e o perfil DESATIVADO (papel_atual() devolve NULL) — que nao deve continuar | |
| 32 | src/lib/actions/relatorios.ts:89 | COMENTÁRIO | H | diz (`papel_atual() in ('admin','operador')`, migration 0063) e o que a ADR-002 §3 | "diz" presente |
| 33 | src/lib/actions/termos.ts:176 | COMENTÁRIO | H | igual, e quem NÃO atende é o perfil DESATIVADO (`papel_atual()` devolve NULL para | |
| 34 | src/lib/actions/tipos-item.ts:24 | COMENTÁRIO | H | A guarda dá a MENSAGEM em pt-BR; a segurança é a RLS da 0114 (`e_admin()`). | |
| 35 | src/lib/auth/CLAUDE.md:135 | COMENTÁRIO (md) | H | `papel_atual()` (o cargo mais forte …) … nenhum código do app o chama (a catraca o recusa) | estado atual da função |
| 36 | src/lib/auth/CLAUDE.md:136 | COMENTÁRIO (md) | H | só vive pareado dentro de `e_admin()`/`pode_escrever()`, nos 24 pisos de cargo | piso de cargo no presente |
| 37 | src/lib/auth/CLAUDE.md:160 | COMENTÁRIO (md) | X | `0061`/`0062` (papéis, `papel_atual`/`pode_escrever_filial`) · `0070` | lista de migrations com número |
| 38 | src/lib/auth/CLAUDE.md:161 | COMENTÁRIO (md) | X | `0072` (`e_admin`/`e_dev`/`pode_escrever`, dev tratado como admin) | lista de migrations com número |
| 39 | src/lib/auth/CLAUDE.md:170 | COMENTÁRIO (md) | X | `0249`–`0253` (F72: o piso `papel_atual() is not null` sai das 19 policies de leitura) | citação datada F72 |
| 40 | src/lib/auth/acesso.ts:115 | COMENTÁRIO | H | O cargo SEM empresa (`papel_atual()`) continua só piso de policy (F67). | "continua" presente; F67 é cite |
| 41 | src/lib/auth/papeis.ts:10 | COMENTÁRIO | H | `papel_atual()` / `e_admin()` / `e_dev()` / `pode_escrever()` / `pode_escrever_filial()` | "A TRAVA ESTÁ NO BANCO"; `e_dev()` já removida na F67 (defasado) |
| 42 | src/lib/auth/papeis.ts:16 | COMENTÁRIO | H | `plataforma_admins`, sem membership — `papel_atual()`/`papel_na_empresa()` o devolvem a elas | presente |
| 43 | src/lib/auth/papeis.ts:42 | COMENTÁRIO | H | continua em `PAPEIS` porque é o cargo de NAVEGAÇÃO da plataforma (papel_atual() o devolve a ela) | presente, contexto F69B |
| 44 | src/lib/auth/papeis.ts:88 | COMENTÁRIO | H | Espelha `pode_escrever()` do banco (migration 0072) | "Espelha" presente |
| 45 | src/lib/auth/papeis.ts:95 | COMENTÁRIO | H | NÍVEL ADMINISTRADOR — admin OU dev. Espelha `e_admin()` do banco, que a 0072 redefiniu | "Espelha" presente (é o comentário a mudar) |
| 46 | src/lib/auth/papeis.ts:96 | COMENTÁRIO | X | para `papel_atual() in ('admin','dev')`. | definição datada pela 0072 na linha 95; não é descrição de hoje |
| 47 | src/lib/auth/papeis.ts:100 | COMENTÁRIO | D | `e_admin()`, e este arquivo o recusaria antes — a action falharia com "restrita a administradores" | histórico do "ERA" sem fase no trecho; pode ser lido como presente. Decisão: fica (passado) |
| 48 | src/lib/auth/recorte-leitura.ts:20 | COMENTÁRIO | H | modo leitura a todo logado ativo (o piso é `papel_atual() is not null` no banco, migrations 0070/0073) | frase presente; já defasada pela F72 |
| 49 | src/lib/itens/chave.ts:5 | COMENTÁRIO | X | movimentação (a policy de INSERT de `itens` passou de `e_admin()` para | citação datada 0125 |
| 50 | src/lib/itens/chave.ts:6 | COMENTÁRIO | X | `pode_escrever()`, 0125). Cadastro aberto sem deduplicação vira catálogo com | continuação da 49 |
| 51 | src/lib/queries/dev.ts:39 | COMENTÁRIO | D | RPCs da 0077 (`ultima_migracao_aplicada` …) têm guarda interna `e_dev()`, que lê `papel_atual()` | misto: incidente datado (30/07) + `e_dev()` já removida na F67 |
| 52 | src/lib/queries/dev.ts:47 | COMENTÁRIO | H | o piso da 0070 é `papel_atual() is not null`, e `eventos_admin` pede `e_admin()` | presente; já defasado pela F72 |
| 53 | src/lib/queries/dev.ts:48 | COMENTÁRIO | H | pede `e_admin()`, que o dev atende). | presente |
| 54 | src/lib/queries/eventos-admin.ts:16 | COMENTÁRIO | H | `select ... using (e_admin())`. Quem não é admin recebe ZERO linhas do próprio Postgres | |
| 55 | src/lib/queries/relatorios/recorte-filiais.ts:27 | COMENTÁRIO | H | A RLS de `filiais` não recorta linha nenhuma (`using (papel_atual() is not null)`, 0070) | presente; já defasado pela F72 |
| 56 | src/lib/storage/copiar-antes-de-remover.ts:248 | COMENTÁRIO | H | service role. A policy de DELETE do bucket é `e_admin()` e quem chega aqui já passou por | |
| 57 | src/lib/supabase/rpc.ts:21 | COMENTÁRIO | H | `papel_atual()` devolve NULL para perfil desativado — o tipo gerado diz que não | |
| 58 | src/lib/supabase/rpc.ts:211 | CÓDIGO | — | `papel_atual: {` (chave de `ESCALARES_ANULAVEIS`, objeto `as const`) | código de app; não é comentário |
| 59 | src/lib/types/database.ts:2062 | CÓDIGO (gerado) | — | `e_admin: { Args: never; Returns: boolean }` | gerado; só contado |
| 60 | src/lib/types/database.ts:2284 | CÓDIGO (gerado) | — | `papel_atual: {` | gerado; só contado |
| 61 | src/lib/types/database.ts:2294 | CÓDIGO (gerado) | — | `pode_escrever: { Args: never; Returns: boolean }` | gerado; só contado |
| 62 | supabase/CLAUDE.md:22 | COMENTÁRIO (md) | H | o `papel_atual()` não está em policy de leitura nenhuma desde a F72 (0249–0253) | descreve o estado de hoje; cita F72 |
| 63 | supabase/CLAUDE.md:24 | COMENTÁRIO (md) | H | Ele só vive dentro de `e_admin()` e `pode_escrever()`, nos 24 pisos de CARGO | piso de cargo no presente |
| 64 | supabase/CLAUDE.md:25 | COMENTÁRIO (md) | H | `pode_escrever()`, nos 24 pisos de CARGO das policies de escrita e de `/admin` | piso de cargo no presente |
| 65 | supabase/CLAUDE.md:153 | COMENTÁRIO (md) | H | O ramo da plataforma. `papel_atual()`, `empresas_do_membro()`, `empresas_de_escrita()` … | presente |
| 66 | supabase/CLAUDE.md:154 | COMENTÁRIO (md) | H | e `perfis_de_colegas()` têm um ramo `where public.e_plataforma()` … `papel_atual` dá `'dev'` ANTES da membership | presente; instrução de recriação |

## Notas

- **Fora do universo, por desenho (não contados):** `docs/`, `supabase/migrations/`, `supabase/tests/`, `CHANGELOG.md` e `scripts/` citam as mesmas funções em grande número. Não estão no escopo deste censo (só `src/**` e CLAUDE.md).
- **Limite:** a classificação é de texto. Não confere se o corpo da função ou a policy mudou. Por isso o X (citação datada) é só o rótulo do comentário, não garante que o fato dentro dele seja verdadeiro hoje.
- **Pendências para a F72B:**
  - Os H de `papeis.ts:95` (comentário "Espelha `e_admin()`") são os que o insumo apontou para reescrever. O espelho TS (`eAdmin`, `podeEscrever`) fica.
  - `papeis.ts:10` e `queries/dev.ts:39` citam `e_dev()`, que já não existe desde a F67: a reescrita dos dois deve sair junto com a F72B.
  - Os H de `recorte-leitura.ts:20`, `queries/relatorios/recorte-filiais.ts:27` e `queries/dev.ts:47` já estavam defasados pela F72 (0249–0253), antes desta fase.
  - Os D (`papeis.ts:100`, `queries/dev.ts:39`) foram mantidos conforme a leitura de contexto acima. Se o Johnny preferir, podem ir para H na reescrita.
