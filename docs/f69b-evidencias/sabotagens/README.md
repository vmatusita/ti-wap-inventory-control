# Sabotagens A–J da F69B, com a saída real (mesa PGlite, 04/12/2026)

Cada letra é uma sabotagem da ordem da fase. A–H são mutações do injetor (`scripts/db/mutacoes.mjs`) rodadas na mesa com a
cadeia até a `0230`; no injetor, roteiro VERMELHO = mutação DETECTADA = sucesso. I e J são roteiros de rollback. O CI
(`banco-sem-docker`) é a autoridade; a mesa antecipa. Comando-base, do diretório do repositório:
`node <mesa>/rodar.mjs mutar --repo <repo> --carregar <mesa>/base-0230.tgz --ids <ids>`.

| Letra | O que a sabotagem faz | Mutação(ões) | Quem acusou |
|---|---|---|---|
| A | `e_plataforma()` volta a exigir a membership | `f69b-e-plataforma-presa-a-membership` | P1a (`plataforma_sem_membership`) |
| B | um conjunto e o piso sem o ramo da plataforma | `f69b-empresas-do-membro-sem-ramo-da-plataforma`, `f69b-piso-sem-ramo-da-plataforma` | P3a, P2d |
| C | `perfis_de_colegas()` sem os perfis da plataforma | `f69b-perfis-sem-os-da-plataforma` | P4d |
| D | `perfis_de_colegas()` devolve todos ao membro comum | `f69b-perfis-de-todos-para-o-membro-comum` | P4e |
| E | a trava do último admin conta a plataforma / o dev | `f69b-ultimo-admin-conta-a-plataforma`, `f69b-ultimo-admin-conta-o-dev` | P5a; P11d (estado de expansão) |
| F | RPC de conta aceita o cargo dev / a conta da plataforma como alvo | `f69b-vinculo-aceita-o-cargo-dev`, `f69b-gestao-aceita-o-cargo-dev`, `f69b-gestao-aceita-a-conta-da-plataforma` | P6a, P6b, P6d, P7b |
| G | o banco aceita membership para a conta da plataforma | `f69b-membros-aceita-a-conta-da-plataforma` | P8a, P8b |
| H | a legada volta numa função de observabilidade | `f69b-observabilidade-volta-a-legada` | 4c (`definer_sem_tenant`) |
| I | o `F69B-1` recria a membership com o `created_at` de um literal, não do `valor_anterior` de `backups_migration` | edição numa CÓPIA de `supabase/` fora do repositório | rb4 (`f69b_rollback`) |
| J | o encadeamento dos 13 rollbacks F62 a F69B | nenhuma (roteiros reais) | verde, salvo f67 rb2/rb6 e f67b rb4/rb7 (ambiente da mesa) |

Arquivos: `A.txt` … `J.txt` (um por letra).

## Notas

- **E, lado TS (trava de mesa), F e H, lado TS:** não foram sabotados aqui. As travas de mesa TypeScript vermelhas antes da
  fase estão em `../B-travas/travas-ts-vermelhas-head.txt` e `../B-travas/catraca-legada-*`.
- **E:** `f69b-ultimo-admin-conta-o-dev` é equivalente depois da contração (não há dev em `membros`); só o P11d, que roda
  no estado de expansão (o `F69B-1` rodado dentro do roteiro, com a membership dev da plataforma plantada), a derruba.
- **I:** a cópia sabotada ficou só no scratchpad. O literal é o `created_at` da membership restaurada (o resto da linha
  ainda lê o backup); o roteiro altera o `valor_anterior` antes do `F69B-1` e confere a restauração contra o valor alterado.
- **J:** as quatro falhas conhecidas são de AMBIENTE da mesa (impressão das policies, `62` contra o esperado do CI), não da fase.
