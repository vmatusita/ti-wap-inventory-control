# F71 · Frente F · `docs/ESPECIFICACAO.md` — trecho → fonte

Medido em 09/12/2026. A spec foi de 127.121 para 153.486 bytes (486 para 592 linhas). O §3 ("## 3. Usuários e perfis" até a
linha antes de "## 4.") não foi tocado: fica byte a byte como estava, e quem o escreve é o agente principal. Siglas: ADR =
`ADR-002-papeis-e-permissoes.md`; ARQ = `ARQUITETURA.md`; PLAN = `PLAN-F71.md`; CENSO = `f71-evidencias/A-censo/spec-1-6.md` e
`spec-7-13.md`; MIG = `supabase/migrations`.

| Trecho novo ou mudado | Fonte |
|---|---|
| Cabeçalho v2.0 · 09/12/2026; "em produção desde 15/07/2026" | PLAN decisão 5; `src/lib/versoes/registry.ts` (v1.0.0, 15/07/2026, F4); CENSO L5 |
| Título sem "— WAP"; nome do produto "Estoque TI" | `src/lib/identidade/sistema.ts:23-25` (o nome do sistema é do produto, não da empresa) |
| Bloco "Como ler" | PLAN decisão 5 (texto do bloco) |
| §1: "a WAP foi a primeira empresa; única em produção até a F73" | PLAN §1 fato 11 (1 empresa em cada banco); ordem F71, Frente F ("a segunda empresa real"); MIG `0152` (WAP = empresa legada) |
| §2: relatórios por link da empresa (`/r/<slug>/relatorios`) | ADR §20.2 itens 2, 3 e 6 |
| §2: go-live "já aconteceu em 15/07/2026"; dia a dia manual | `registry.ts` v1.0.0; CLAUDE.md regra 2 |
| §2: operação por empresa e cargo | ARQ §4.1; ADR §15.2 |
| §2: i18n proibido | CLAUDE.md (Stack, "Proibidos") |
| §2 "O que ainda não existe": 2ª empresa (F73) | PLANO-MULTIEMPRESA, F73; ordem F71 Frente F |
| §2: criar empresa só por migration, sem tela de sigla/cor/régua | PLANO-MULTIEMPRESA ficha F70B ("Não entra", L2160-2164); ordem F71 Frente F |
| §2: telas sem sessão com a marca da WAP até a F73 | ADR §25.2 item 6; decisão 08/12-4 |
| §2: retenção sem decisão | PLANO-MULTIEMPRESA §10 item 7 |
| §4: máquina de estados igual para toda empresa; `transferencia` dentro da empresa | CENSO §4 ("a máquina de estados não mudou com a virada"); MATRIZ-REGRAS R-ACC-98 (L1200); ARQ §3 |
| §4: título "origem 0004; vigente 0109 e 0150" | ARQ §3 (L43-48); CENSO §4 ERRADO 1 |
| §4: diagrama com `WAP0001234`/"Fulano" | CLAUDE.md regra 2 (dado fictício); PLAN N30 (o prefixo é a sigla) |
| §5 `empresas`: colunas e CHECKs | MIG `0152:75-100`; sigla `0237:31-32`; deny-all: PLAN §1 fato 11 |
| §5 `empresa_id` em toda tabela, sem default, único por empresa | CENSO §5 (F64, F67C, R-ACC-99); ADR §19 |
| §5 `membros`, `encerrado_em`, 3 estados | MIG `0153`, `0242:25`; ARQ §4.6 |
| §5 `plataforma_admins`, CHECK `membros_sem_cargo_dev` | ADR §23.2 item 1; MIG `0224`–`0230` |
| §5 `empresa_dominios`, `dominios_da_empresa`, aba Domínios | MIG `0218:57`, `0244`; ADR §26.2 item 3; `src/components/admin/usuarios/abas-usuarios.tsx:13-29` |
| §5 `filiais`: slug único por empresa | MIG `0170` (`unique (empresa_id, slug)`); CENSO §5 |
| §5 `ativos`: único por filial | MIG `0091:71-76`; CENSO §5 ERRADO 1 |
| §5 `profiles`: cargo e `ativo` em `membros`, legado congelado | ADR §15.2; CENSO §5 ERRADO 2 |
| §5 `senhas_acesso`: por empresa, 5 ativas, bcrypt no banco, sessão opaca de 24 h | MIG `0211:39`, `0211:80`, `0212`; ADR §20.2 itens 1-3 |
| §5 `relatorios_gerados`: `empresa_id` | MIG `0171`; `src/lib/relatorios/versao-snapshot.ts` |
| §5 `itens`, `kits_modelos`, `colaboradores`, `tipos_item`: únicos por empresa | MATRIZ-REGRAS R-ACC-99 (L1201); MIG `0162` |
| §5 vocabulário do import por empresa (Emenda F71) | R-ACC-102; MIG `0162`, `0169`, `0173`; `src/lib/actions/importar.ts:409-417` |
| §5 "filial" é o termo para toda empresa | PLAN N28 (decisão 08/12-2) |
| §5 régua do patrimônio da empresa | MIG `0152:85`; `src/lib/patrimonio.ts:47`; ADR §25.2 item 4; PLAN N30 |
| §5 duplicidade por filial; conflito dentro da empresa | MIG `0091`; ARQ §4.4 (0191); `src/lib/ativos/identidade.ts:85-95`; PLAN N08 |
| §6.1 login: domínios da empresa; quem se cadastra por fora nasce sem vínculo | ADR §22.2 itens 2-3; PLAN N23 (MIG `0222`/`0223`) |
| §6.5 relatórios `/r/<slug>` | ADR §20.2 item 6; CENSO §6 ERRADO 2 |
| §6.6 Administração: abas, Tirar da empresa, senhas da empresa | `abas-usuarios.tsx`; ARQ §4.6; ADR §26.2 itens 1-3 |
| §6.6 "exportar backup CSV" retirado | `ls src/app/(app)/admin` (só `importar` cita backup); CENSO §6 ERRADO 3. PENDÊNCIA aberta no retorno |
| §6.7 Versões por empresa | decisão 09/12-5; `src/app/(app)/versoes/page.tsx:15-27`; MIG `0248`; `src/lib/versoes/visiveis.ts` |
| §6.8 `/dev` só da plataforma; lista das contas da plataforma | ADR §23.2 itens 1-2; ADR §26.2 item 6; `src/lib/auth/acesso.ts:351-356` |
| §6 Emenda F71 (campo Empresa, moldura, empresa do formulário, registro de outra empresa, slug de filial) | ADR §24.2 itens 3, 4, 5, 7, 8; ADR §25.2 itens 2, 5 |
| §6 mesa de conflitos por empresa | MIG `0191`; PLAN N07; ADR §17 |
| §6 "lê tudo da empresa"; arquivo de gerados da empresa; operador cria colaborador **e** item | ARQ §4.1; MIG `0171`; CENSO §6 ERRADO 6-8; regra 15 do §8 |
| §7 porta `/r/<slug>`, Consolidado da empresa, o que a porta não entrega | ADR §20.2 itens 2-6; ADR §21.2 itens 1, 2, 4, 6; ADR §21.3; ADR §24.2 item 6; `recorte-filiais.ts:16-60`; `lista-branca-porta.ts:12-17, 231-247`; CENSO §7 ERRADO 1-5 |
| §7 Realtime com `filter empresa_id`; sessão por senha como `anon` | ADR §18.2 item 6; ADR §20.2 itens 1-2; ADR §21.5 item c; CENSO §7 ERRADO 6 |
| §7.1 escopo, versão por empresa, rotas da porta, acesso | `src/lib/actions/relatorios.ts:97-103`; MIG `0171`; ADR §20.2 itens 5-6; CENSO §7.1 |
| §8 regra 5 e Emenda F24: dentro da empresa | MATRIZ-REGRAS R-ACC-98; `src/lib/actions/ativos.ts:75-76`; ADR §17 |
| §8.1 termo só para empresa com modelo; `.docx` da linha | MIG `0192:11-38`; `src/lib/termos/CLAUDE.md`; ADR §18.2 item 1; ADR §25.2 item 5; CENSO §8.1 |
| §9 stack vigente = lista do CLAUDE.md; ECharts proibido | CLAUDE.md (Stack); CENSO §9 ERRADO 1, 7 |
| §9 arquitetura e padrões de segurança | ADR §16, §20.2, §22.2; ARQ §4.1; CENSO §9 ERRADO 2-6 |
| §10 go-live global feito; scripts com guarda; uma empresa só | `registry.ts` v1.0.0; `scripts/import/CLAUDE.md`; CENSO §10 |
| §10.1 seed fictício, nunca em produção | CLAUDE.md regra 5; `scripts/seed.ts` (empresa_id em todo INSERT, CENSO §10.1) |
| §10.2 Emenda F71: admin da empresa, conflito na empresa, vocabulário e régua da empresa, backup por empresa | MIG `0199:550`; `importar.ts:413-417, 462-463`; MIG `0191`, `0235`, `0236`; ADR §18.2 itens 2-3; CENSO §10.2 ERRADO 1-5 |
| §11 bloco histórico com ponteiros | CENSO §11; `docs/prompts/README.md`; PLANO-MULTIEMPRESA |
| §12 riscos 1/3 encerrados; 4 (porta sem nome de pessoa); 6 (administrador por empresa) | ADR §20.5(b), §21.2 item 2, §23.2 item 3; CENSO §12 |
| §12 risco 5 (free tier, gatilhos) | CLAUDE.md regra 3; `PLANO-PRODUTO-MULTIEMPRESA.md` §8 |
| §12 sem backup CSV mensal | CENSO §12 PENDÊNCIA: `.github/workflows/` só tem `saude.yml`; sem `vercel.json` agendado |
| §13 respostas e atas (15/07 Pré-F4, 22/07 acesso, 14/07 F5A, 14/07 F3B) | `docs/DECISOES.md` (cabeçalhos citados, L457, L1239, L224, L194); CENSO §13 |
| §13 P5 upload do PDF assinado aberto | `src/components/ativos/confirmar-assinatura-dialog.tsx:27,86`; CENSO §13 |
| §13 abertas apontam ao §10 do plano; P5 e P7 sem item lá | PLANO-MULTIEMPRESA §10 (itens 1-11, nenhum cobre P5 nem P7) |
| Glossário: Cargo, Empresa, Filial, Vínculo, Plataforma, Empresa da sessão | ADR §15.2, §23.2, §24.2; ARQ §4.6; MIG `0152`, `0170` |

## Blocos históricos criados (texto original preservado)

§1 (inteiro, em citação), §2 (5 bullets), §4 (parágrafo "Hoje as planilhas…" e a coluna de estados), §5 (slugs e dúvida das
filiais, volumes de colaboradores, De→Para de motivos, patrimônio da carga), §6 (3 trechos), §7 (Power BI), §8 (regra 7), §9
(a escolha da stack), §10 (a carga), §10.1 (o seed), §11 (inteira), §12 (os seis riscos). As emendas datadas `Emenda F…`
ficam no texto como regras vigentes (ver o bloco "Como ler").

## Frases revogadas no arquivo (medição de 09/12/2026, normalizada)

- Antes: "nivel unico" ×2, "dev ⊃ admin" ×1, "e_dev()" ×1, "nenhum codigo gerado" ×1, "dominios-email.ts" ×1, "5 filiais" ×1.
- Depois: "nivel unico" ×1, "dev ⊃ admin" ×1, "e_dev()" ×1, "dominios-email.ts" ×1, "5 filiais" ×1.
- No §3 (do agente principal): "nivel unico" ×1, "dev ⊃ admin" ×1, "e_dev()" ×1, "dominios-email.ts" ×1.
- Fora do §3: só "5 filiais" ×1, citação histórica no bloco de §10.1 (o seed de antes do go-live). "nenhum codigo gerado" saiu.

## Correção após revisão adversarial (09/12/2026)

Os 7 achados foram conferidos no arquivo e no código; todos reais, exceto o remédio do 7 (ver abaixo). Bytes finais da spec: ver retorno.

| Achado | Resposta | Fonte |
|---|---|---|
| 1. Emendas datadas reescritas (F24 mesa/regra 1/§10.2, F25, F37, F56, nota F34, P1, P2) | Devolvidas ao texto de HEAD (linhas 221, 297, 338, 384, 392, 398, 460, 555, 556 e §13 P1/P2). O fato "da empresa" foi para blocos Emenda F71 novos: §6 (a mesa e os cadastros, por empresa) e §8 regra 1 (a identidade é por empresa); P1 e P2 ganharam só uma frase "Hoje"/"SUPERADA" depois da resposta datada | MIG `0191`; ADR-002 §17, §20.2, §21.2; `src/lib/ativos/identidade.ts:84-88`; CLAUDE.md regra 2 e modelo de acesso |
| 2. "Como ler" dizia que emenda datada é regra vigente | Reescrito: a emenda registra a regra na data; a mais recente vale; trecho velho marcado SUPERADO. Marcados no lugar: F25/`/itens` (SUPERADO pela F42, §6) e F38/lançamento avulso (SUPERADO pela F41, regra 16); a linha 556 ganhou ponteiro para a Emenda F71 da regra 1 | spec §6 (F42, nas linhas do bloco "Some daí o toggle"), §8 regra 16 |
| 3. Identidade "dentro de cada filial" (§5) | Corrigido: identidade por empresa; o banco garante unicidade por filial (0091); manual e edição recusam em qualquer filial da empresa; só o import faz coexistir | `identidade.ts:84-88`; MIG `0091`; spec §3.9 |
| 4. `contexto_da_sessao` no glossário | Trocado por `contexto_com_marca`, migration `0238` | MIG `0241` (drop de `contexto_da_sessao`); spec §3.6 |
| 5. Frase "sem importação depois do go-live" no §6 item 4 | Reescrita: a operação manual é a entrada do dia a dia; o único import é o de startup por filial (§10.2) | spec §10.2 e Emenda F7; CLAUDE.md regra 2 |
| 6. P1 com "da WAP" e lista de cinco no presente | Resposta datada de HEAD restaurada; acrescentado "Hoje: a lista de filiais é dado do banco (`filiais`) e é de cada empresa" | `antes-09-12.txt:14` (6 filiais); PLAN-F71 R02 |
| 7. P5 e P7 sem item no §10 do plano | Recusado o remédio de editar o plano (arquivo de outro dono, fora do meu escopo); a spec agora diz que a F71 deixa a pendência para abrir os itens 12 e 13; vai como PENDÊNCIA no retorno | `PLANO-MULTIEMPRESA.md` §10 itens 1-11 |

Citações históricas que sobram (n = o que o teste conta): "nivel unico" ×1 (§13, resposta datada de 09/07/2026 da pergunta 2, seguida de "Resposta SUPERADA (F68)"); "5 filiais" ×1 (§10.1, dentro do bloco "> **Histórico (09/07/2026)" do seed).
