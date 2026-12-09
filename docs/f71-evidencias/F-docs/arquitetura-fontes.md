# ARQUITETURA.md — trecho → fonte (F71, Frente F)

Sem banco: toda fonte é arquivo do repositório. Pendência de banco: nenhuma.

| Trecho (docs/ARQUITETURA.md) | Fonte |
|---|---|
| §2 `filiais`: cadastro por empresa; WAP com 6 filiais (09/12/2026) | PLAN-F71 §1, R02 (medição); `filiais.empresa_id` na `0152` |
| §2 `senhas_acesso`: por empresa, bcrypt dentro do banco, formato "antigo" | `0208`–`0212` (0212:11-18, 83-180); `0211:30` `senha_acesso_criar`; `0219:23,138` |
| §2 `empresas` lida pelo contexto da sessão | `0238` `contexto_com_marca`; emendas F70/F70B do próprio §4 |
| §2 `membros` / `plataforma_admins`: a plataforma não é membro | `0230:193` (CHECK `membros_sem_cargo_dev`); `0225`; `0228:6-7` |
| §4.1 lista de domínios é dado da empresa; sem espelho TypeScript | `0218:77-79` (seed), `0222`, `0241:20`; `supabase/tests/dominios_login.sql:71`; `src/lib/auth/espelho-dominios.test.ts` |
| §4.1 `CARGOS_CONCEDIVEIS` | `src/lib/auth/papeis.ts:45` |
| §4.1 rótulo "Domínios" | `abas-usuarios.tsx:27` |
| §4.3 dev é da plataforma; só por migration; nenhuma membership é dev | `0228:6-7`; `0230:193`; `0230:161-162` (`membros_guarda_dev`); RUNBOOK-BANCO anexo F69B |
| §4.3 `exigir_gestao_de` recusa 'dev' pedido e conta de plataforma como alvo (42501) | `0228:51-58`; vigente `0243_gestao_recusa_encerrado.sql` (recusas antes do "Usuário não encontrado") |
| §4.3 apagar conta/encerrar sessões por `e_dev_na(p_empresa)` | `0228:78`; só a plataforma satisfaz (`0225`/`0185`) |
| §4.4 13 + a 14ª de diagnóstico | `src/lib/queries/dev.ts:217-299,338` (`CHECAGENS`, `CHECAGENS_DE_DIAGNOSTICO`); `0246` |
| §4.4 guardas das duas portas da integridade | `0229:7-15,24-35` ("a guarda era … passa a ser e_plataforma()"; "plataforma OU membro ativo de ALGUMA empresa"); supabase/CLAUDE.md |
| §4.4 zona destrutiva: `e_dev_na(p_empresa)` só a plataforma passa | `0190:74`; `0230:193` |
| §4.5 porta pública `/r/<slug>`, cookie `wap_porta`, 308 | `src/lib/auth/porta-rotas.ts:18-41`; `src/proxy.ts:161-172`; `0209`, `0210`, `0212`; `src/lib/supabase/publico.ts`; `catalogo_secdef.sql` (`k_secdef_anon`) |
| Emenda F71 e §10: quem vê cada versão | `0248`; `src/lib/versoes/visiveis.ts:33`; `src/lib/queries/versoes.ts`; `src/lib/queries/formas/versoes.ts:11`; `src/app/(app)/versoes/page.tsx`; PLAN-F71 decisão 5 |
| §10: escrever na ajuda sobre a empresa | `src/lib/ajuda/sem-empresa.test.ts`; `src/lib/ajuda/sem-sigla.test.ts:62`; decisão 09/12-6 |

## Achados do revisor (rodada 2)
- Guardas da integridade pela legada: REAL, corrigido (0229).
- §4.3 dev por empresa: REAL, reescrito (0228/0230/0243).
- Zona destrutiva "dev DAQUELA empresa": REAL, corrigido (0190:74 + 0230).
- "O repositório não guarda cópia da lista": REAL (seed na 0218 e roteiro), reescrito.
- Arquivo de fontes ausente: REAL, este arquivo.
