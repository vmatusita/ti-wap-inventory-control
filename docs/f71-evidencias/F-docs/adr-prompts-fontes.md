# F71 · Frente F · ADRs (cabeçalho) e `prompts/README.md` — fontes

Medido em 09/12/2026 na branch `f71-documentos-alcancam-o-sistema`, com a mesma normalização de `scripts/docs/docs-vivos.test.ts`
(NFD sem marcas, minúsculas, sem crase e asterisco, espaços colapsados; cabeçalho = do início até o primeiro `## `).

## Cabeçalhos dos ADRs: frase revogada × n no cabeçalho

| ADR | Frases revogadas no cabeçalho (antes) | Depois | Classificação |
|---|---|---|---|
| ADR-001 | 0 (o título diz `"USING true"`, sem os parênteses da frase `using (true)`) | 0 | nada a contar |
| ADR-002 | 0 | 0 | nada a contar |
| ADR-003 | 0 | 0 | nada a contar |

Bytes: ADR-001 7421 → 7807; ADR-002 136535 → 136969; ADR-003 14810 → 15013. Corpo dos três: intocado (diff = 1 linha inserida em cada, +0 −0).

## Linha "Estado em 09/12/2026" acrescentada (uma por ADR)

| Trecho | Fonte |
|---|---|
| ADR-001: "emendada ... o recorte de leitura é por empresa (Emenda F66, no rodapé; ADR-002 §16)" | `ADR-001` seção "Emenda F66 (24/09/2026)" (linha 48); `ADR-002` §16 (linha 348) |
| ADR-001: "o caminho do visualizador por senha é o da porta pública por empresa (ADR-002 §20, §21)" | `ADR-002` §20 (linha 567) e §21 (linha 648); censo `A-censo/revogadas-adr-divida.md`, linha do cabeçalho ADR-001 ("superado ... o caminho do visualizador por service_role (F68, ADR-002 §20)") |
| ADR-002: "em vigor com emendas — §13 a §26 (F22 a F70C), cada uma com o status próprio" | os títulos `## 13.` a `## 26.` do próprio ADR-002 (linhas 203–1149); censo, linha do cabeçalho ADR-002 ("14 emendas (§13-§26)") |
| ADR-002: "o cargo mora por empresa (§15)" | §15, status: "muda onde o cargo mora" (linha 303) |
| ADR-002: "a leitura leva o termo da empresa (§16)" | título do §16 (linha 348) e Emenda F66 do ADR-001 (policies com o termo de empresa em AND) |
| ADR-002: "a plataforma fica fora de `membros` (§23)" | título do §23 (linha 881); `docs/README.md` linha 299 (F69B) |
| ADR-002: "a governança de usuários e domínios é da empresa (§26)" | título do §26 (linha 1149); `docs/README.md` linha 352 |
| ADR-002: "Onde uma emenda contradiz o corpo, vale a emenda mais recente" | critério do censo (`A-censo/revogadas-adr-divida.md`, "Criterio de classe"); PLAN-F71 §0 (o corpo do ADR é contexto da data). Regra de leitura, não fato do sistema |
| ADR-003: "quatro emendas (F63, F64, F65 e F66B, no rodapé)" | títulos `## Emenda F63/F64/F65/F66B` (linhas 89, 113, 132, 155) |
| ADR-003: "classe da migration, prova pela chave do catálogo, passo pós-deploy, CHECK aditivo" | títulos das quatro emendas (resumo dos títulos) |

## `docs/prompts/README.md`

| Trecho | Fonte |
|---|---|
| Linha F71 na tabela, depois da F70C, "Em execução desde 09/12/2026 (alvo v1.83.0)" | tarefa do agente principal (versão 1.83.0, fecho é dele); data do dia |
| "a fase que o fecho da F70C deixou como a próxima" | linha F70C do mesmo índice: "O próximo prompt é o da **F71**" |
| spec, `PLANEJAMENTO.md` e `ARQUITETURA.md` descrevem o sistema de hoje; `CLAUDE.md` enxuto com ponteiros (09/12-7); índice reclassificado e índice por fase das atas; Versões por empresa (09/12-5, migration `0248`, função de leitura); ajuda sem "WAP", "Tirar da empresa", aba "Domínios", espelho dos domínios sai (09/12-6); duas travas novas | `docs/prompts/F71-documentos-alcancam-o-sistema-ultracode.md` ("Esta fase entrega") e fatos medidos da tarefa; `0248_versoes_por_empresa.sql` |
| "Plano: `docs/PLAN-F71.md`" | arquivo existe (73,6 KB). "Relatório: `docs/RELATORIO-F71.md` (a escrever no fechamento)" — o arquivo ainda não existe, no molde da linha F70C |
| Outros lugares do índice que repetem F70C | `grep F70` no arquivo: só as linhas 97–101 (tabela). Nenhum cabeçalho, contador ou lista de status a espelhar |

Bytes de `prompts/README.md`: 108919 → 110062 (+1 linha, a da F71).

## Citações históricas devolvidas (`prompts/README.md`, trecho inteiro)

Cada uma está em linha de fase concluída, descrevendo o que a fase entregou na data (não reescrita); nenhuma em texto do sistema de hoje (a linha 166 citada na ordem não tem mais a frase: o total medido é 3).

| Frase | n | Linha | Motivo |
|---|---|---|---|
| nivel unico | 1 | 60 (F21) | "O fim do nível único" na entrega da F21 de 29/07/2026: o que a fase encerrou |
| dev ⊃ admin | 1 | 62 (F22) | hierarquia entregue pela F22 em 30/07/2026, em linha de fase concluída |
| e_dev() | 1 | 91 (F67) | "`e_dev()` sai": o que a F67 retirou, em linha de fase concluída |

## Pendências

- O teste `docs-vivos.test.ts` ainda conta os ADRs inteiros (a reclassificação do `docs/README.md` é de outro agente): hoje reprova ADR-001 e ADR-002 no corpo. No cabeçalho, medido por script, são 0 nos três.
- A lista `CITACOES` do teste precisa receber as três linhas acima (arquivo `docs/prompts/README.md`); `prompts/README.md` é vivo pelo `docs/README.md` (seção "Documentos vivos", linha 62). Não editei o teste.
