# F71 · Frente B — as travas, vermelhas antes do conserto (09/12/2026)

Cada arquivo é a saída real da trava contra a árvore de `f71-documentos-alcancam-o-sistema` ANTES da mudança que ela
cobra. Nenhuma trava foi escrita para passar: todas nasceram vermelhas pelo motivo certo.

| trava | arquivo | vermelha por quê | fica verde quando |
|---|---|---|---|
| documentos vivos | `scripts/docs/docs-vivos.test.ts` → `docs-vivos-vermelha.txt` | 73 ocorrências de frase revogada em 17 documentos vivos (o `CLAUDE.md` da raiz: 6) | cada descrição corrigida no lugar e cada citação histórica contada em `CITACOES` (Frente F) |
| mapa do `CLAUDE.md` | `scripts/docs/claude-md-mapa.test.ts` → `claude-md-mapa-vermelha.txt` | `src/lib/relatorios/montagem` fora da lista de aninhados; os 12 topos de `src/components` e `api/ auth/ login/ r/` de `src/app` fora do mapa | o `CLAUDE.md` enxuto (Frente F) |
| linguagem neutra das versões | `src/lib/versoes/registry.test.ts` (bloco F71) | verde hoje: nenhuma entrada acima da 1.82.0 ainda — a prova vermelha é a sabotagem C | — |
| filtro de versões | `src/lib/versoes/visiveis.test.ts` → `visiveis-vermelha.txt` | o módulo `visiveis.ts` não existe | Frente D |
| a função da 0248 | `supabase/tests/versoes_por_empresa.sql` → `versoes-por-empresa-vermelha.txt` (mesa PGlite, cadeia até a 0247) | `versoes_visiveis_desde(uuid)` não existe | a migration 0248 (Frente C) |
| o espelho dos domínios | `src/lib/auth/espelho-dominios.test.ts` → `espelho-dominios-vermelha.txt` | `dominios-email.ts` existe, 10 arquivos o importam, um literal com domínio real fora da lista contada | o espelho apagado e a ajuda apontando para a aba (Frente D) |
| a sigla em `src/` | `src/lib/identidade/sem-sigla.test.ts` → `sem-sigla-vermelha.txt` | a ajuda deixou de ser isenta: 14 literais nomeiam a WAP como empresa, mais o literal do espelho | a ajuda neutra e o espelho fora (Frente D) |
| a ajuda | `src/lib/ajuda/sem-empresa.test.ts`, `conteudo/versoes-do-sistema.test.ts`, e os blocos F71 de `conteudo/gestao.test.ts`, `comecar.test.ts`, `referencia.test.ts` → `ajuda-vermelha.txt` | 11 asserções: "WAP" como empresa, domínio real, o espelho importado, a prosa de "Tirar da empresa" e da aba "Domínios" ausente, o rótulo da tela de senha errado, a ajuda de Versões sem a regra | Frente D |
| o índice da ata | `scripts/docs/indice-decisoes.test.ts` → `indice-decisoes-vermelha.txt` | `docs/DECISOES-INDICE.md` não existe | o índice gerado (Frente F) |
| a ponte seed × roteiro | `src/lib/validators/dominios-sql.test.ts` | verde: reescrita para não depender do espelho (o seed das migrations × o D1 de `dominios_login.sql`) | — |

As asserções que mudaram de forma (todas mais fortes, nenhuma afrouxada) estão declaradas no relatório: as que liam
`DOMINIOS_TEXTO`/`DOMINIOS_OPERADOR` passaram a ler a função real da mensagem, o rótulo real da aba e a ausência de domínio;
a de `comecar.test.ts` que conferia o rodapé da tela de senha contra a própria ajuda passou a conferir contra `acesso-form.tsx`.
