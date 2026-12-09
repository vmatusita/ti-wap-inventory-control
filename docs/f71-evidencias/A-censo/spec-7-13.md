# F71 · Frente A — censo de `docs/ESPECIFICACAO.md` §7 a §13 + Glossário

Documento medido: `docs/ESPECIFICACAO.md` (486 linhas; numeração `L<n>` = linha do arquivo). Repositório na v1.82.0 (`package.json`), branch `f71-documentos-alcancam-o-sistema`.

Legenda: **CONTINUA** = verdade hoje (com fonte). **ERRADO** = afirmação falsa hoje (com a verdade e a fonte). **HISTÓRICO** = contexto de origem/narrativa datada (marcar como tal, não apagar). **PENDÊNCIA** = frase sem fonte confirmada. `[OMISSÃO]` = a frase deixou de ser verdadeira por não dizer a empresa/porta.

Fontes-chave (abreviadas): `ADR` = `docs/ADR-002-papeis-e-permissoes.md` (§20 porta F68, §21 ao vivo na porta F68B, §22 identidade F69, §24 empresa da sessão F70, §25 marca F70B, §18 Storage/Realtime F67B); `ARQ` = `docs/ARQUITETURA.md`; `README` = `docs/README.md`; `MONT` = `src/lib/relatorios/montagem/CLAUDE.md`; `TERM` = `src/lib/termos/CLAUDE.md`; `IMP` = `scripts/import/CLAUDE.md`; `LB` = `src/lib/relatorios/lista-branca-porta.ts`.

## Placar (contado, não estimado)

| Seção | Linhas | ERRADO | HISTÓRICO | Emendas datadas inline (grep) |
|---|---|---|---|---|
| §7 Relatórios | L293–L320 | 6 | 2 | 10 (L293–L335, junto com §7.1) |
| §7.1 Snapshot gerado | L322–L334 | 4 | 1 | (incluído acima) |
| §8 Regras de negócio | L336–L355 | 1 | 4 | 15 (L336–L367, junto com §8.1) |
| §8.1 Termos | L357–L366 | 3 | 0 | (incluído acima) |
| §9 Stack e arquitetura | L368–L385 | 7 (1 omissão) | 1 | 0 |
| §10 Carga inicial | L387–L401 | 1 | 2 | 0 |
| §10.1 Seed | L403–L405 | 0 | 1 | 1 |
| §10.2 Import por filial | L407–L433 | 5 | 11 | 24 |
| §11 Fases | L435–L449 | 3 | 9 (a seção inteira) | 2 |
| §12 Riscos | L451–L458 | 1 | 3 | 1 |
| §13 Perguntas | L460–L468 | 2 | 5 | 2 |
| Glossário | L472–L484 | 3 (+1 omissão) | 2 | 0 |
| **Total** | | **36** | **41** | |

Sobre a contagem: HISTÓRICO conta blocos de narrativa de origem (data, caso, número de linhas de planilha real), não emendas vigentes. Emenda vigente com cabeçalho datado (ex.: F16, F24, F38) está em CONTINUA; a coluna da direita só diz quantas marcas há, porque o redator da F71 vai precisar decidir onde o rótulo "(Emenda …)" vira texto corrente.

Achado colateral (fonte contraditória, não é da spec): `ARQ` L226–L242 (§4.5) e `ARQ` L304 ainda descrevem o visualizador como `service_role` + cookie HMAC + `scrypt` + `/relatorios/**`, e `ARQ` L299/L296 usam `p_filial`/"consolidado = todas as filiais" sem empresa. Isso contradiz `ADR` §20–§21 e as linhas de `ARQ` L369–L372 (a porta `/r/<slug>`, `wap_porta`, bcrypt no banco). Para esta spec, a verdade usada é `ADR` §20/§21 + o código (`src/lib/auth/porta-rotas.ts`, `src/lib/relatorios/lista-branca-porta.ts`, `src/lib/queries/relatorios/recorte-filiais.ts`).

---

## §7 Relatórios: ao vivo e gerados (L293–L320)

### CONTINUA
- Estrutura em 3 grupos + Saídas/Entradas/Transferências/Pendências, KPIs com Δ e cor por indicador, chips-âncora, chevrons mobile, legendas e "Como ler este relatório" (L300–L314): é o snapshot V2 montado por `src/lib/relatorios/montagem/` (`MONT` L1–L12) e a mesma montagem serve operador e porta (`ADR` §21.2 item 1). Os campos de snapshot que a porta entrega estão em `LB` L35–L130 (kpis, grupos, tabelas, manutenção, estorno).
- KPIs com link para `/ativos` só para o operador; o snapshot congelado e o visualizador não recebem link (L302): a porta é de leitura, sem `href` para fora de `/relatorios` (`ADR` §21.2 item 3; `LB` L12–L17).
- Estoque as-of reconstruído por função SQL (L316): `rel_estoque_asof_filiais` (`ARQ` L300; custo orçado em `docs/perf/asof-orcamento.json`, `ARQ` L300).
- Sem export CSV dos relatórios (L316): confirmado, `src/components/relatorios/tabela-movimentacoes.tsx:33` ("Sem export CSV (removido na v2").
- Tempo real do operador por Realtime nas três tabelas e revalidação ~60 s para a sessão por senha (L318): `src/components/relatorios/realtime-refresh.tsx` (três assinaturas, canal por escopo) e `src/components/relatorios/viewer-auto-refresh.tsx:12,101` ("Atualiza sozinho a cada 60 segundos"); porta refaz as leituras a cada 60 s (`ADR` §21.5 item c).
- Resumo no formato do e-mail, copiar texto e imprimir (L312): sem alteração encontrada.
- Teto de 2.000 linhas por tabela do período com aviso (não está na spec; ver ERRADO 6 abaixo): `ARQ` L301 + `src/lib/relatorios/teto-tabela.ts`.

### ERRADO (6)
1. **L297** "Ao vivo — `/relatorios/[filial]`: manda-se o link (e a senha de acesso)". O link do visualizador é `/r/<slug-da-empresa>/relatorios/<filial>`; a senha é DA empresa (conferida no banco, bcrypt, no máximo 5 ativas por empresa, sessão opaca de 24 h em `sessoes_visualizador`, cookie `wap_porta`, `path=/r/<slug>`). `/relatorios/**` sem operador responde 308 para `/r/wap/relatorios/**`; `(app)/relatorios/acesso` só redireciona. Fonte: `ADR` §20.2 itens 2, 3, 6; `src/lib/auth/porta-rotas.ts:14–22,36–38` (`SLUG_EMPRESA_LEGADA`, `PORTA_COOKIE`, `caminhoDaPorta`); `src/app/(app)/relatorios/acesso/page.tsx:11–16`; `ARQ` L369–L370. `/relatorios/[filial]` continua existindo, mas só para o operador logado (`src/app/(app)/relatorios/[filial]/page.tsx`).
2. **L300** "a visão consolidada `/relatorios/geral`". O Consolidado é o de UMA empresa: a lista explícita das filiais da empresa (inclusive as desativadas), nunca soma de empresas; a empresa é a escolhida da sessão (operador) ou a da senha (porta). Fonte: `src/lib/queries/relatorios/recorte-filiais.ts:16–23,46–60` (`filiaisDaEmpresa`, "o Consolidado de A somava ativo de B" antes da F70); `ADR` §24.1(b), §24.2 item 6; `ADR` §21.3 ("o Consolidado = as filiais da empresa, montado por dentro, nunca recebido do chamador"). O slug `geral` segue sendo o do Consolidado (`src/lib/unidades/slugs.ts:36`).
3. **L306** item 5 "Pendências — termos não assinados, devoluções com itens faltantes, ativos parados em triagem". No ao vivo pela porta (visualizador) `pendencias: null` por desenho: o bloco não existe para quem entra por senha; nos GERADOS ele sai (`pendencias: [{chave,rotulo,total}]`, `LB` L65). Fonte: `MONT` L18–L21; `ADR` §21.6 ("O relatório ao vivo com pendências na porta (`pendencias: null` por desenho)"). A spec diz que o visualizador não vê links/termos (L302, L365), mas não diz que não vê Pendências ao vivo.
4. **L308–L309** (tabelas 6 e 7, colunas "Colaborador/Setor", "Colaborador", "Setor"). Para o visualizador essas colunas chegam vazias: nenhum campo de pessoa sai pela porta (`saidas[].colaboradorSetor`, `entradas[].colaborador`, `entradas[].setor`, `movimentacoesItens[].colaborador`), nem os ids internos. Fonte: `LB` L231–L247 (`CAMPOS_QUE_NAO_SAEM`); `ADR` §20.2 item 5, §21.2 item 2. O texto livre (obs, chamado, texto de anotação) SAI (`LB` L15–L17; `ADR` §20.5b, risco declarado).
5. **L303** card de manutenção "anotações (autor+data)". O autor da anotação não sai para o visualizador (`manutencao[].anotacoes[].autor` → nulo; `manutencao[].ativoId` ausente), então "(autor+data)" vale só para operador. Fonte: `LB` L243–L244.
6. **L318** "Sessões por senha não têm credencial de banco e não abrem websocket". A segunda metade continua (60 s de revalidação). A primeira é imprecisa: a sessão da porta é uma linha no banco (`sessoes_visualizador`) apresentada como token opaco, e o app fala com o banco como `anon` por 2 funções `security definer`, sem client de sessão e sem service role (`ADR` §20.2 itens 1–2; `ARQ` L370). E a assinatura Realtime do operador passou a levar `filter: empresa_id=eq.<id>` e canal por escopo (`ADR` §18.2 item 6; `src/components/relatorios/realtime-refresh.tsx:7,18,72`) — a frase cita as tabelas sem dizer que são da empresa.

### HISTÓRICO (2)
- **L295–L298** "Dois modos… substituem o e-mail semanal (decisão de 09/07/2026)". Contexto de origem da seção.
- **L320** "Por que não Power BI… 09/07/2026". Decisão datada; a frase final ("o Postgres aceita conexão direta do Power BI… sem mudar nada") não tem fonte e, com um banco para várias empresas e RLS por empresa, **PENDÊNCIA**: a conexão direta exigiria papel de banco com recorte de empresa; nenhum documento lido trata disso.

### Nota
- L303 traz 4 emendas inline vigentes (v1.71.1, F14, F15, F16) e L311/L314 outras 2 (F16, F17); são verdade hoje, só têm cabeçalho datado.

---

## §7.1 Relatório gerado da semana (L322–L334)

### CONTINUA
- Botão "Gerar relatório" para Operador ou Administrador, Consulta não gera (L326): `src/lib/actions/relatorios.ts:85–95` (`exigirPapel(client, 'operador')`; hierarquia inclui dev). Policy de INSERT por `pode_escrever` (`ARQ` L80–L110).
- Snapshot congelado em `relatorios_gerados`, versão `max+1`, a versão 1 acessível com aviso (L327–L328): `src/lib/relatorios/versao-snapshot.ts:25–60` (`ehViolacaoDeVersao`, renumeração); o schema 1 continua legível (L329): `LB` L33–L35 (schemas 1 e 2).
- Histórico de gerados com período, filial, versão, autor, data (L330): `src/app/(app)/relatorios/gerados/page.tsx` existe.
- HTML autocontido segue no backlog (L332): nenhuma rota/ação encontrada (`grep` por "autocontido" só em `docs/PLANEJAMENTO.md:113,122`).
- Observações das movimentações em destaque (L334): texto livre sai também pela porta (`LB` L15).

### ERRADO (4)
1. **L326** "escopo por filial ou geral". "Geral" é o Consolidado da empresa da guarda (`aut.empresaId`); filial é resolvida DENTRO dessa empresa; a action recusa se a empresa do render mudou. Fonte: `src/lib/actions/relatorios.ts:97–103`; `ADR` §24.2 itens 3–4.
2. **L328** "regerar o mesmo período cria a versão 2" é verdade só dentro da empresa: a chave de unicidade é `(empresa_id, periodo_de, periodo_ate, coalesce(filial_id,-1), versao)`; o Consolidado de A e o de B não se superam. Fonte: `src/lib/relatorios/versao-snapshot.ts:50–64` (`chaveVersao(empresaId, …)`; migration `0171`).
3. **L329–L330** "a página `/relatorios/gerados/[id]` renderiza… `/relatorios/gerados` lista todos". Os endereços são os do operador; o visualizador usa `/r/<slug>/relatorios/gerados[/<id>]` (`src/app/r/[empresa]/relatorios/(sessao)/gerados/**`), com o snapshot passando pela lista branca (sem pessoa, sem ids) — e "todos" é todos DA empresa escolhida/da senha. Fonte: `ADR` §20.2 itens 5–6; `ADR` §24.2 item 6 ("o gerado aberto (pela empresa do PRÓPRIO gerado)"); `src/lib/auth/porta-rotas.ts:36–38`.
4. **L331** "Acesso: a mesma senha de acesso dos relatórios". A senha é da empresa e só abre a porta dela (a diagonal: sessão de A com slug de B dá 404). Fonte: `ADR` §20.2 itens 2–3, §21.2 item 4.

### HISTÓRICO (1)
- **L324** "pedido do Johnny em 09/07/2026" e a frase "Download como HTML autocontido… backlog da F5" (L332) como nome de fase.

---

## §8 Regras de negócio e validações (L336–L355)

### CONTINUA
- Regra 1 (L338) sem patrimônio vira pendência; regra 2 máquina de estados (L340); regra 3 saída/devolução/checklist (L341); regra 4 termo `sim/não/enviado/gerado` (L343); regra 6 estorno + `ajuste` (L345); regras 7–9 (L346–L348); regras 10–16 (F38/F41, L349–L355): a spec é fonte da regra e não houve emenda posterior ao item; `ARQ` L1–L21 (movimentação como fonte da verdade, UI segunda linha).
- Emenda F18 (L342) pendência de item por movimentação: `pendencias_item`, "resolver é definitivo", import não abre pendência — sem mudança encontrada em `ARQ`.
- F24 (L339) a unicidade do par é POR FILIAL; conflito entre filiais derivado; transferir um lado para a filial do outro é recusado; ativo sem patrimônio e sem service tag nunca entra em conflito: migrations `0091`, `0097`, `0099` (`chave_identidade_ativo`), `ARQ` L219.
- Regra 5 (L344) "Transferência entre filiais… aparece no relatório das duas": continua, **dentro da empresa** (a FK de `movimentacoes` para `filiais` é composta por `empresa_id`, `MATRIZ-REGRAS` R-ACC-98 na linha 1200 e `k_pares_com_duas_relacoes`, L1216). Ressalva, não erro: a spec não diz que não há transferência entre empresas.

### ERRADO (1)
1. **L339** (Emenda F24) "cadastro manual, corrigir patrimônio e definir service tag continuam **recusando** par que exista em **qualquer** filial" e "a aba Conflitos entre filiais". "Qualquer filial" é "qualquer filial DA MESMA EMPRESA": o mesmo par em duas empresas não é conflito nem é recusado; as views de conflito agrupam por (empresa da filial, chave) e a RPC de exclusão recalcula o grupo dentro da empresa. Fonte: `ARQ` L219 (migration `0191`); `src/lib/actions/ativos.ts:75–76` (`unidadesDaMesmaEmpresa`, "o par de outra empresa não é o mesmo equipamento"); `ADR` §17.

### HISTÓRICO (4)
- **L342** (F18) "corrige o bug antigo em que o `triagem_ok` zerava o campo inteiro" e a referência à migration `0049`.
- **L346** (regra 7) "era um erro real nas planilhas — 6 casos".
- **L349** (regra 10) "Isto substitui o comportamento anterior, em que o lote entrava linha a linha" + a nota F41 que riscou parte dela.
- **L355** (regra 16) "Isto substitui a exceção que a regra 10 abria".

---

## §8.1 Geração de termos pelo sistema (L357–L366)

### CONTINUA
- Termo pronto, todo campo editável, preview do `.docx` fiel ao download (L359): `TERM` L1–L10.
- Emenda F39 (L361): linha de acessórios por tipo, parágrafo some sem periférico, `{outros_componentes}` na devolução: `TERM` ("acessorios.ts").
- 7 modelos, 5 de responsabilidade + 2 de devolução, tablet e "outro" sem modelo (L363–L364): `ls src/templates/termos` = 7 arquivos; `src/lib/termos/tipos.ts:52`.
- Versão única, snapshot em `termos_gerados`, gerar de responsabilidade marca o ativo como `gerado`, que continua pendência (L365–L366): sem mudança.
- Visualizador por senha NÃO vê termos (L365): `LB` L122 (só `termo_assinado` na lista de ativo; nenhum termo/arquivo).

### ERRADO (3)
1. **L359** "o sistema oferece o termo pronto". Só para empresa com modelo: a lista é o banco, `empresas_com_modelo_de_termo()` (hoje só a WAP) e o gatilho `termo_exige_modelo_da_empresa` recusa (42501, "A emissão de termo ainda não está disponível para esta empresa."); a tela esconde o botão por `emite_termo` do contexto. Fonte: migration `0192` (L11–L15, L30–L38); `TERM` ("`disponibilidade.ts` (F70B)"); `ARQ` L338.
2. **L363** "A caixa/logos/marca d'água/cláusulas são idênticas aos modelos manuais que a WAP já usa". Verdade para os 7 modelos que existem, mas eles são DA WAP: liberar uma segunda empresa é migration nova com os modelos dela, não é configuração. Fonte: `TERM` ("Liberar uma empresa não é código: é migration com os modelos dela"); `0192` L36 ("Uma empresa nova entra aqui SÓ com os modelos .docx dela").
3. **L365** "`.docx` no Storage privado (bucket `termos`)… Só o operador autenticado acessa". O `.docx` é da LINHA de `termos_gerados`: lê quem é membro ativo da empresa da linha (inclusive consulta), escreve quem pode escrever aquela linha, e nome sem linha não é gravável; a linha nasce antes do arquivo. Fonte: `ADR` §18.2 item 1; `TERM` ("`persistir.ts` (F67B) — a LINHA antes do arquivo"); migrations `0197`/`0198`.

### HISTÓRICO (0)
Nenhum bloco: as emendas F39 e a regra 8.1 são vigentes.

---

## §9 Stack e arquitetura (L368–L385)

### CONTINUA
- Tailwind 4 + shadcn (L375), Recharts v3 via `chart` do shadcn (L376), Zod + Server Actions (L378), Vercel conta Pro (L379): `package.json` (tailwindcss ^4, recharts ^3.9.2, zod ^4.6.5); `CLAUDE.md` (raiz) "Stack (fechada)". Next.js 16 App Router/Turbopack e Supabase (Postgres, Auth, RLS, Realtime) continuam (L374, L377).
- "Server Components casam com relatórios sempre-frescos" e "escritas via Server Actions": `ARQ` L267–L280.
- Custo R$ 0, Supabase Free e Vercel Pro (L385): `CLAUDE.md` regra 3; `docs/PLANO-PRODUTO-MULTIEMPRESA.md:170` ("Supabase Free (produção + ensaio) e a conta Vercel Pro existente").

### ERRADO (7, 1 deles omissão)
1. **L374** "linha 16.2.x é a atual (conferido em 09/07/2026)". Hoje é Next 16.3.5 (`package.json`: `next 16.3.5`, `react 19.3.0`).
2. **L381** "RLS garante no banco que só operador logado lê/escreve". Todo logado ATIVO lê, e lê só a empresa dele; escreve conforme o cargo e as filiais (quatro cargos). Fonte: `ARQ` L80–L110 (§4.1), `ADR` §15–§17.
3. **L381** "o visualizador por senha nem credencial de banco tem (as páginas de relatório dele são servidas pelo servidor)". Parcialmente ultrapassado: ele entra por duas funções `security definer` executáveis por `anon`, com sessão em tabela deny-all, e a montagem do relatório roda no servidor Next com a chave `anon` — nunca service role nem client de sessão. Fonte: `ADR` §20.2 itens 1–2, §21.2 item 1; `ARQ` L370.
4. **L383** "RLS em todas as tabelas (`authenticated` = operador: tudo; `anon`: nada)". `authenticated` = todo logado ativo, recortado por empresa (`empresa_id = any (array (select public.<fn>()))`) e pelo cargo; `anon` executa exatamente 2 funções (`relatorio_publico_abrir`, `relatorio_publico_dados`), nominais em `k_secdef_anon`. Fonte: `ARQ` L80–L110, L369–L371; `ADR` §20.2 item 1 (R-ACC-144).
5. **L383** "acesso por senha 100% no servidor (hash scrypt, cookie httpOnly assinado, revogação com efeito imediato, escopo restrito às rotas de relatório)". Hoje: bcrypt (`pgcrypto`, custo 10) conferido DENTRO do banco; o app não lê hash e `senha-sessao.ts` foi removido; portador é token opaco (só o sha-256 no banco, 24 h no banco); cookie `wap_porta` com `path=/r/<slug>`; revogação vale na chamada seguinte (continua). Fonte: `ADR` §20.2 itens 2–3, §21.2 item 8; `ARQ` L370 e L372; `src/lib/auth/porta-rotas.ts:23–27`.
6. **L383** "convites com expiração e restritos aos domínios corporativos da §3 (validação na aplicação e no banco)". Os domínios são dado por empresa (`empresa_dominios`), lidos pelo admin da empresa e mudados só pela plataforma na aba "Domínios"; convite e troca de e-mail validam pela lista da empresa; `dominios-email.ts` é só o retrato da WAP para a ajuda. Fonte: `ARQ` L341 e L342; `ADR` §22.2 item 2; `README` L345–L363 (F70C).
7. **[OMISSÃO] L372–L379** a tabela de stack não lista as dependências que a stack "fechada" já inclui: react-hook-form, TanStack Table, date-fns, PapaParse, ExcelJS, docxtemplater, pizzip, docx-preview, sonner, Vitest/Testing Library/happy-dom, Playwright (scripts), tsx. Fonte: `CLAUDE.md` (raiz) "Stack (fechada)"; `package.json` (27 dependências em `dependencies`). A tabela da spec fica incompleta, não falsa linha a linha.

### HISTÓRICO (1)
- **L370** "Confirmada em 09/07/2026" e as justificativas L374–L379 ("Preferência do Johnny", "~1,2k ativos, ~100 mov/mês", "o MCP já está conectado para eu criar schema/migrations direto"). Contexto de origem da escolha. **PENDÊNCIA:** o volume "~1,2k ativos / ~100 mov/mês" não foi remedido para o conjunto multiempresa em nenhum documento lido.

---

## §10 Carga inicial única (go-live) — scripts, não tela (L387–L401)

### CONTINUA
- `scripts/import/` existe como ferramenta da janela de go-live, com guardas anti-produção (`guard.ts`) e motor puro `carga.ts`/`plano.ts`/`normalizar.ts`; não é feature do app: `IMP` L1–L18; `CLAUDE.md` raiz regra 2.
- "Não há sincronização recorrente com planilhas" (L389): `CLAUDE.md` regra 2 ("O dia a dia é 100% manual").
- O go-live global aconteceu: `src/lib/versoes/registry.ts:1424–1428` (v1.0.0, 15/07/2026, F4, "Go-live: os dados reais das cinco filiais entram no sistema").
- A carga, hoje, exige que as filiais sejam de UMA empresa só e grava a empresa em todo INSERT: `IMP` L12–L14; `scripts/import/carga.ts:129–152`.

### ERRADO (1)
1. **L401** "A planilha da Matriz cobre só a Matriz; se existirem inventários das outras filiais, importam-se pelos mesmos scripts dentro da janela de go-live — depois dela, equipamento novo entra pelo fluxo manual de compra". Depois do go-live, o go-live de uma filial nova (ou a reabertura de uma) é o import de startup em `admin/importar` (§10.2 da própria spec, L409–L411), não os scripts nem só a compra manual; a janela dos scripts fechou em 15/07/2026. Fonte: `ARQ` L282–L286; `IMP` L10–L14.

### HISTÓRICO (2)
- **L389** "executada de forma autônoma pelo Claude Code (com os CSVs fornecidos pelo Johnny)… Reexecutável durante a janela do go-live".
- **L391–L399** os 4 passos e a lista de "casos já identificados nos dados reais" (5 patrimônios duplicados, grafias `WAP4491` × `WAP0004491`, "Termo" com "15/12/2025"). É a descrição do ensaio de dezembro/julho; não é mais procedimento ativo. Se a F71 mantiver, marcar como "como a carga de 15/07/2026 foi feita".

---

## §10.1 Dados fictícios de desenvolvimento (seed) (L403–L405)

### CONTINUA
- Seed 100% fictício, apagável por reset; fictício jamais roda em produção depois do go-live (`CLAUDE.md` regra 5). O seed grava `empresa_id` em todo INSERT (`scripts/seed.ts:682–735`).

### ERRADO (0)

### HISTÓRICO (1)
- **L405** "Enquanto o importador não roda com os dados reais… o go-live com o importador (F4) começa de banco limpo" e os números "~1.200 ativos… ~700 movimentações… 7 meses… 5 filiais". **PENDÊNCIA:** os números do seed não foram remedidos (não é o foco da F71; abrir `scripts/seed.ts` se a frase for mantida).

---

## §10.2 Import de startup por filial (L407–L433)

### CONTINUA
- Tela `admin/importar` para o go-live de cada filial; só modo *Substituir tudo*; "Atualizar" adiado (L409, L412): `ARQ` L282–L284.
- Só administrador importa; a RPC `importar_ativos_substituir` recusa quem não é admin DA empresa (`e_admin_na(p_empresa)`): `supabase/migrations/0199_contracao_backups_por_empresa.sql:550`; guarda `exigirAdmin` + `conferirEmpresaDoRender` em `src/lib/actions/importar.ts:8,521`.
- Tudo-ou-nada com erros linha a linha, correção no preview, `arquivoHash` do CSV original, backup antes, confirmação digitando o nome da filial, TOCTOU sob advisory lock, `import_logs` (L414–L421): `ARQ` L284–L286.
- Tetos do arquivo (1 MB, 2.000 linhas, 40 colunas, 768 KB de conteúdo, XML descomprimido) (L423): `src/lib/import/limites.ts:34,50–51,65`.
- Compra de abertura SEMPRE baseline, marcada `import startup dd/MM/yyyy` (F8, L429); a F7H está marcada como superada (L428); o patrimônio ausente importa como nulo com pendência "sem patrimônio físico" (F7E/F7-pós, L425, L430); service tag vazia importa com pendência (F15, L433); modelo que repete a marca é limpo (F7K, L432); `.xlsx` lido direto, ExcelJS (F7G, L427): sem mudança encontrada; `exceljs ^4.4.0` em `package.json`.
- Vocabulário (unidade, tipo, situação, prefixo) lido do banco e passado por parâmetro (F56): `ARQ` L322.

### ERRADO (5)
1. **L417** "a linha cujo par… **já existe em OUTRA filial** deixou de bloquear… conflito entre filiais". É "outra filial DA MESMA EMPRESA": o motor compara com as unidades da empresa da filial do import ("o par de outra empresa não é conflito"). Fonte: `src/lib/actions/importar.ts:462–463` (`unidadesDaMesmaEmpresa`); `ARQ` L219.
2. **L419** "O conflito é DERIVADO (`v_conflitos_filiais`, migrations `0092`/`0096`)… transferir… recusado (`0097`)". A derivação vigente agrupa por (empresa da filial, chave) (migration `0191`, com `0235`/`0236` na mesa); `0092`/`0096` não são mais a definição vigente. Fonte: `ARQ` L219; `ADR` §17.
3. **L421** "backup automático… (bucket privado `backups-import`, baixável)". O backup é da EMPRESA DO CAMINHO (`<família>/empresa-<uuid>/…`), baixável só por quem administra aquela empresa; os backups antigos (sem empresa) ficam legíveis só pelo admin da WAP. Fonte: `ADR` §18.2 itens 2–3; `src/lib/storage/caminho.ts` (citado em `ADR` §18.2); migration `0199`.
4. **L426** (F7F) "o extrator só captura o token `[A-Z]{2,4}\d{7}`" / `NB-WAP0001234` / `WAP0001234`. A régua do patrimônio é da empresa: `patrimonio_digitos` (1–12, padrão 7) e a sigla vêm da linha de `empresas`; o formato é do TypeScript (`formatoPatrimonio(digitos, sigla)`) e o import usa o da empresa DA FILIAL. Fonte: `ARQ` L337; `src/lib/actions/importar.ts:413–417`; `ADR` §25.
5. **L431** (F7J) "só para prefixos de patrimônio conhecidos (`WAP, PRO, LEA, TEC, STF, PAT, NOO`)". A lista não é fixa: é a tabela `import_prefixos_patrimonio`, chaveada por `(empresa_id, prefixo)`; hoje esses são os da WAP. Fonte: migrations `0139`/`0162`/`0169` (L1–L25 da `0169`); `src/lib/actions/importar.ts:409–417` (`lerVocabularioImport(client, empresaDoPlano, …)`); `ARQ` L322.

### HISTÓRICO (11)
- **L407** o cabeçalho de 10 datas e siglas de fase (F7 … F7K).
- **L417** "REVOGA PARCIALMENTE a decisão 4 da F7C".
- **L423** (F56) a narrativa "a RPC simplesmente abortava no meio… o backup ficava órfão" (o efeito vigente — `0140` e os tetos — fica em CONTINUA).
- **L425** (F7E) "117 cards de 1 linha no CSV real".
- **L426** (F7F) "o maior plano real mede ~0,7 MB", "provou-se em DEV… ~1,0–1,4 s", e a frase "teto de corpo elevado para 8 MB" já corrigida na própria linha pela F56.
- **L427** (F7G) "~355 dos 1.100 ativos da Matriz… `#######`".
- **L428** (F7H) toda — está marcada "SUPERADA pela Emenda F8".
- **L429** (F8) "a Matriz mostrou 809 dessas compras… UPDATE pontual".
- **L430** (F7-pós) a narrativa da decisão de 20/07/2026 sobre revogar a invariante da F7F.
- **L431** (F7J) a narrativa "decididos pelo Johnny" e `0037`.
- **L432** (F7K) o exemplo `HP HP Pro SFF 280 G9` e "limpam-se na re-importação (Matriz)".

### Nota
- A seção tem 24 marcas de emenda inline. F15 (L433) não tem narrativa de origem e fica 100% CONTINUA.

---

## §11 Fases de entrega (L435–L449)

### CONTINUA
- Nada a manter como verdade de hoje. O critério de pronto da F2 já vem marcado histórico pela nota da F34 (L447).

### ERRADO (3)
1. **L442** (F3) "`/relatorios/[filial]` + consolidado, tempo real, snapshot versionado, acesso por senha". O acesso por senha foi refeito na F68/F68B (porta `/r/<slug>`); ver §7. Fonte: `ADR` §20–§21.
2. **L444** (F4) "cutover: planilhas viram só-leitura… e **nenhuma tela de importação existe no app**". Existe: `admin/importar` (F7, 16/07/2026; spec L409). A própria seção §10.2 desta spec diz "Emenda à regra 'não existe tela de importação'". Fonte: `ARQ` L282.
3. **L445** (F5) lista como backlog "estoque mínimo por item (reorder point)… kits de lote salvos". Entregues na F12 (23/07/2026): `CHANGELOG.md:2794` ("O estoque mínimo por item e os kits de movimentação (5.9) saíram na F12"). O upload do PDF assinado (item 5.5) continua aberto: `src/components/ativos/confirmar-assinatura-dialog.tsx:27,86`.

### HISTÓRICO (9 — a seção inteira)
- As 7 linhas da tabela (F0, F1, F2, F3, F3B, F4, F5), a nota da F34 (L447) e o parágrafo "Ordem pensada para o sistema ficar demonstrável cedo…" (L449). A tabela para na F5; o sistema está na v1.82.0 e o escopo de F6 a F70C não existe na spec. Onde a verdade mora hoje: `docs/README.md` (as seções "Antes de…" F61–F70C, L92–L363), `CHANGELOG.md` e `src/lib/versoes/registry.ts`; o plano F45→F73 está em `docs/PLANO-MULTIEMPRESA.md` (`README` L21, L48).

---

## §12 Riscos e pontos de atenção (L451–L458)

### CONTINUA
- R2 adoção (≤30 s por registro, lote, atalhos) (L454): princípio de produto, sem contradição encontrada.
- R5 (L457) os limites do Supabase Free, "2 projetos gratuitos — produção + ambiente de ensaio": `docs/PLANO-PRODUTO-MULTIEMPRESA.md:170,181` (e gatilhos de upgrade com N empresas, que a spec não cita).

### ERRADO (1)
1. **L456** (R4 LGPD) "nomes de colaboradores visíveis a quem tiver uma senha de acesso… a senha só abre as rotas de relatório; senhas rotuladas e revogáveis". Hoje a porta não entrega nome de pessoa nenhum (lista branca no banco e no TS); o risco que sobra é o texto livre (observação, anotação, chamado), declarado como risco aceito; as senhas são por empresa. Fonte: `LB` L12–L17, L231–L247; `ADR` §20.5(b), §21.2 item 2.

### HISTÓRICO (3)
- **L453** (R1) "Limpeza de dados subestimada… ensaiada com as planilhas reais antes do go-live" (go-live feito em 15/07/2026, `registry.ts:1424`).
- **L455** (R3) "evitar sistema e planilha em paralelo… a virada acontece de uma vez na F4".
- **L457** "números conferidos em 09/07/2026".

### PENDÊNCIA (1)
- **L458** (R6) "segundo admin de contingência (pergunta 7) + backup CSV automático mensal". Não há agendamento de backup mensal em `.github/workflows/` (só `saude.yml`, sondas de saúde, `cron` L44, L46) nem em `vercel.json`; "backup agendado" aparece como backlog F5 em `docs/PLANEJAMENTO.md:122`. A pergunta 7 está aberta (ver §13). Nenhuma fonte confirma a mitigação.

---

## §13 Perguntas em aberto (L460–L468)

Título "em aberto": 5 das 7 já têm resposta. Resposta por pergunta:

| # | Linha | Estado | Onde está a resposta |
|---|---|---|---|
| 1 Filiais oficiais | L462 | Respondida 15/07/2026 (já riscada). Matriz, CD-Afonso Pena, Linhares, Eusébio, Serra são as filiais DA EMPRESA WAP; outra empresa terá as dela. | `docs/DECISOES.md:457` (ata 15/07/2026 · Pré-F4); `docs/ANALISE-PLANILHA-F4.md`; `registry.ts:1424–1428` ("cinco filiais") |
| 2 Escopo do visualizador | L463 | Respondida 09/07/2026, **resposta superada**: "toda senha vê todos os relatórios de todas as filiais" virou "toda senha vê todas as filiais DA EMPRESA da senha"; senha por empresa, no máximo 5 ativas. | `ADR` §20.2 itens 2–3; `ADR` §21.2 item 4 (diagonal por linha) |
| 3 Convites por domínio | L464 | Respondida 09/07 e emendada 22/07 (Stefanini, `0041`). **Segunda emenda não escrita**: a lista de domínios é dado de cada empresa e muda pela aba "Domínios" (F70C). | `ARQ` L341–L342; `ADR` §22.2 item 2; `README` L345–L363 |
| 4 Nº do chamado | L465 | Respondida de fato, sem riscar: guarda-se só o número do chamado (`movimentacoes.chamado`, texto), o sistema de chamados é "não-objetivo". O **nome** do sistema de chamados não aparece em nenhum documento lido. | `docs/ESPECIFICACAO.md:46`; `LB` L68,L122 (`chamado` é campo de texto) |
| 5 Termo: PDF assinado | L466 | Parcialmente respondida (F5A gera o `.docx`; a flag `gerado` mantém a cobrança). A parte do **upload do PDF assinado segue aberta** (item 5.5 da F5). | `src/components/ativos/confirmar-assinatura-dialog.tsx:27,86,184–185` ("O PDF assinado não é anexado aqui"); `src/lib/actions/termos.ts:642` |
| 6 Acessórios | L467 | Respondida de fato, sem riscar: acessórios e periféricos viraram **itens por quantidade** (F3B, 14/07/2026, §2 da spec) e, desde a F37/F38, checklist da devolução + lançamentos por tipo; a premissa "só checklist, sem patrimônio próprio" parcialmente superada, "sem patrimônio próprio" continua. | `docs/ESPECIFICACAO.md:48` (nota F3B); §8 regras 11–16 (L350–L355); `src/lib/itens/CLAUDE.md` |
| 7 Segundo admin | L468 | **Aberta.** Nenhuma ata (`docs/DECISOES.md`), README ou onboarding responde "quem cobre". Fato novo que a pergunta não considera: a plataforma tem duas contas de suporte fora de `membros`, e cada empresa precisa de um administrador (trava do último administrador por empresa). | `README` L297–L309 (F69B); `ARQ` L158–L166 |

Contagem: respondidas e riscadas 3 (1, 2, 3); respondidas de fato mas não riscadas 2 (4, 6); parcial 1 (5); abertas 1 (7) + a metade aberta da 5 = **2 abertas efetivas** (5 residual e 7).

### ERRADO (2)
1. **L463** (Q2) a resposta riscada ("toda senha vê todos os relatórios de todas as filiais") não vale mais sem "da empresa".
2. **L464** (Q3) a resposta riscada, mesmo com a emenda de 22/07/2026, não diz que a lista é por empresa.

### HISTÓRICO (5)
- O título da seção e as respostas das perguntas 1, 2, 3 (riscadas), 4 e 6 (resolvidas de fato). Recomendação: o texto da F71 move o "já respondido" para uma lista de decisões fechadas (com data e ata) e deixa em "em aberto" só 5 (residual) e 7.

---

## Glossário rápido (L472–L484)

### CONTINUA
- Server Component / Server Action (L477), Realtime (L478), Reserva técnica (L480), MDM/Pulsus fora de escopo (L481), shadcn/ui (L482): sem mudança encontrada; Realtime hoje com filtro de empresa (`ADR` §18.2 item 6).
- Anexos (L484): `supabase/migrations/` (verdade do banco), `mockups/dashboard-relatorio.html`; "planilhas analisadas em 09/07/2026" é HISTÓRICO.

### ERRADO (3, + 1 omissão)
1. **L474** RLS "o banco recusa a escrita de quem não tem o cargo (ou o vínculo de filial) necessário". Falta a empresa: a leitura também é recortada pela empresa e o cargo é por empresa. Fonte: `ARQ` L80–L110; `ADR` §15–§17.
2. **L475** Cargo "administrador, operador ou consulta". São **quatro** cargos em hierarquia estrita `dev ⊃ admin ⊃ operador ⊃ consulta`, e o cargo é POR EMPRESA (`membros`). Fonte: `ARQ` L80–L110; `ARQ` L112–L120.
3. **L476** Vínculo de filiais "`operador_filiais`… Não restringe leitura". O vínculo é da MEMBERSHIP (`membro_id`/`empresa_id`, FKs compostas que recusam filial de outra empresa) desde a F62; "não restringe leitura" continua verdadeiro quanto a filial, mas a leitura passou a ser restringida pela empresa. Fonte: `ARQ` L104–L108.
4. **[OMISSÃO] L472–L484** não há verbete para os termos que o resto do documento precisará usar: **empresa**, **membro/vínculo (ativo, desativado, encerrado)**, **porta pública** (`/r/<slug>`), **plataforma** (suporte do sistema). Fonte: `ARQ` L244–L266 (§4.6), `ARQ` L369–L372, `README` L297–L309.

### HISTÓRICO (2)
- **L479** Cutover "fim da F4, logo depois da importação dos dados reais" — aconteceu em 15/07/2026 (`registry.ts:1424–1428`).
- **L484** "planilhas analisadas em 09/07/2026".

---

## Resumo cruzado por tema (o que a F71 precisa decidir em cada lugar)

| Tema da virada | Linhas da spec afetadas (§7–§13 + Glossário) |
|---|---|
| Porta pública `/r/<slug>`, senha por empresa, sessão opaca | L297, L331, L329–L330, L381, L383, L442, L456, L463, L318 |
| Consolidado por empresa (sem mistura) | L300, L326, L328, L339, L417, L419 |
| O visualizador não vê pessoa nem Pendências ao vivo | L303, L306, L308–L309, L456 |
| Termo por empresa (modelo, bucket por linha) | L359, L363, L365 |
| Import por empresa (régua, prefixos, backup por caminho, conflito dentro da empresa) | L417, L419, L421, L426, L431 |
| Go-live e carga como histórico | L387–L401, L405, L442–L445, L453, L455, L479 |
| Stack e segurança | L374, L381, L383, L372–L379 |
| Cargo/vínculo/glossário | L474–L476 |
| Perguntas respondidas | L462–L468 |
