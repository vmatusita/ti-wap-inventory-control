# F71 — fontes de docs/PLANEJAMENTO.md (v2.0 · 09/12/2026)

Medido em 09/12/2026. Antes: 180 linhas, 22.101 bytes. Depois da correção do revisor: 33.776 bytes. O texto de julho está dentro de 8 blocos `> **Histórico (09/07/2026)**`; na 1ª versão a §9 perdeu o parágrafo "Manutenção das ordens" e o título "— Estoque TI WAP" da v1.0 não constava de bloco nenhum: os dois foram restaurados palavra por palavra (HEAD:1 e HEAD:180). A afirmação de cópia literal vale agora para a §9 e o cabeçalho; as demais seções não foram recomparadas linha a linha nesta rodada.

| Trecho novo ou mudado | Fonte |
|---|---|
| nº 2 da autoridade "só pelo que ainda manda" | PLAN-F71 decisão 6; CLAUDE.md "Documentos-fonte" 2 |
| versão 1.82.0 no ar, F71 entrega 1.83.0 | package.json:3; tarefa (fatos medidos) |
| Princípio 1 (dado real só por carga/import por filial) | CLAUDE.md regra 2 |
| Princípio 2 (banco protege as regras) | CLAUDE.md "Convenções › Banco"; ARQUITETURA.md §1 |
| Princípio 3 (custo R$ 0) | CLAUDE.md regra 3 |
| Next 16 / 16.3.5; React 19; Tailwind 4; Recharts 3; Zod; RHF; TanStack Table; PapaParse; ExcelJS; docxtemplater; pizzip; docx-preview; date-fns; sonner; tsx; faker; seedrandom; happy-dom; testing-library; Playwright | package.json (dependencies, devDependencies); CLAUDE.md "Stack" |
| Postgres 17 = produção e CI | .github/workflows/ci.yml:195-201 (`image: postgres:17`); ARQUITETURA.md:311 |
| Realtime nas páginas de relatório | src/app/(app)/relatorios/[filial]/page.tsx:196 (`RealtimeRefresh`) |
| Storage dos termos | src/lib/storage/ (caminho.ts, copiar-antes-de-remover.ts) |
| 7 modelos de termo | src/templates/termos (CLAUDE.md "Estrutura"; A-censo/planejamento-arquitetura.md, 7 templates) |
| `db:types`, `db:types:diff`, `db:lock`, `db:test`, `db:test:mutations`, `carga`, `db:seed` | package.json scripts |
| Vitest dois graus (`*.test.tsx`, `*.dom.test.tsx`) | CLAUDE.md "Stack" (Dev) |
| sem Prettier no package.json (CLAUDE.md cita) | package.json (ausente); CLAUDE.md "Stack" — PENDÊNCIA |
| Playwright só em scripts/ | CLAUDE.md "Stack"; package.json devDependencies |
| CI sem Docker, job banco-sem-docker, Postgres como serviço | ci.yml:192-201 |
| Gates `verificar`: lint, testes, tsc, contraste, build, gate de Server Actions | ci.yml:73,77,92,100,106,121 |
| Gates `banco-sem-docker`: migrations em ordem, deriva do database.ts, determinismo, roteiros, injetor incondicional | ci.yml:283,311,339,369,393 |
| os dois jobs são required checks, cobrados pelo nome | ci.yml:179-190 |
| Definição de pronto 1-2 (lint, build, checklist, resumo, ata) | CLAUDE.md regra 7 |
| item 3 (migration nova, `db:lock`) | CLAUDE.md "Documentos-fonte" 3; "Convenções › Banco"; regra 5 (backup/dry-run) |
| item 5 (porta pública `/r/<slug>/relatorios`, cookie `wap_porta`) | A-censo/planejamento-arquitetura.md (src/lib/auth/porta-rotas.ts:19; migrations 0211/0212); PLAN-F71 N14 |
| item 7 (versão, registry, tag; fase MINOR, avulsa PATCH) | CLAUDE.md regra 8 |
| §3 hoje (carga global `scripts/import/`, import por filial `admin/importar`, 100% manual, seed nunca em produção) | CLAUDE.md regras 2 e 5; A-censo/planejamento-arquitetura.md (§3) |
| §4 ponteiros (README.md, CHANGELOG.md, docs/prompts/, PLANO-MULTIEMPRESA.md) | CLAUDE.md abertura; PLAN-F71 R05 |
| notas "backlog da F5 em parte entregue (kits, dark mode, estoque mínimo)" | A-censo/planejamento-arquitetura.md (src/lib/queries/kits.ts; next-themes em package.json; src/lib/relatorios/medidor-minimo.ts) |
| domínios de login = aba Domínios de Administração › Usuários | tarefa (fatos medidos, ajuda); PLAN-F71 decisão 6 |
| §9 modo autônomo, uma ordem por sessão, backup/dry-run | CLAUDE.md "Modo de operação" e regra 5 |
| custos: números de 09/07 não reverificados | A-censo/planejamento-arquitetura.md (PENDÊNCIA) |
| Termos: modelos editados por script, nunca no Word | scripts/termos/CLAUDE.md:3-6; src/lib/termos/CLAUDE.md:5-6 |
| PapaParse gera CSV dos exports; ExcelJS só lê o .xlsx do import | src/lib/csv.ts:1-12; src/lib/import/xlsx.ts:1-4,254 |
| Prettier ausente, ESLint sem regra de formatação | package.json; eslint.config.mjs; DECISOES.md:7195 (revisor, evidência) |
| next-themes em uso, fora da lista do CLAUDE.md | package.json:39; src/components/layout/user-menu.tsx:3; DECISOES.md:1847-1856 |
| Fichas F45–F73 no PLANO-MULTIEMPRESA (§5 F45–F61, §7 F62–F73) | PLANO-MULTIEMPRESA.md:103,703; PLAN-F71 R05 |
| §6 abertura: o CI cobra só a parte mecânica | ci.yml (sem passo de tag/DECISOES); registry.test.ts; cobertura-changelog.test.ts |
| §6 item 6: interface responsiva | ESPECIFICACAO.md:55 (fora de escopo: app nativo) e :411 (Emenda F16, mobile do relatório); CLAUDE.md "Modo de operação" (decidir pela spec) |
| §6 item 7: toda fase ganha versão; 2 a 6 mudanças, sem nome de cliente | CLAUDE.md regra 8 |

## Pendências (sem fonte, não entraram como fato)
- Limites do Supabase Free e plano atual das contas (Vercel Pro / Supabase) em 09/12/2026.
- CLAUDE.md "Stack" cita Prettier, que o repositório não tem, e omite o next-themes, que está em uso (divergências para o CLAUDE.md, fora do meu escopo).

Decisão (ata): "tela em notebook e celular" deixou de ser pendência; a spec manda (responsiva, ESPECIFICACAO.md:55) e o item 6 da §6 foi reescrito sem "vigência a confirmar".
