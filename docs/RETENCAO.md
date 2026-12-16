# Retenção — o dado que o sistema guarda de uma pessoa, por quanto tempo e como se apaga

Documento vivo (F73). Descreve o **mecanismo**: o que cada categoria guarda, quem a alcança, por quanto tempo fica e com que
ferramenta sai. Não é parecer jurídico. A decisão de prazo é de cada empresa cliente; este documento diz onde ela se aplica.

## O prazo

**Definido em contrato com cada empresa; sem contrato, até a empresa pedir.**

Não existe expurgo automático por prazo (decisão 11/12-4 da F73). Só uma rotina apaga sozinha: a semanal dos snapshots
(`/api/cron/snapshots`, toda segunda às 06:17 UTC). Ela poda os **seus próprios** snapshots semanais e guarda os 8 mais novos
de cada empresa. Os snapshots sob demanda, os `antes_de_restaurar` e os `antes_de_remover` ficam até alguém os expurgar.

## As categorias

O mapa de quem alcança vem das policies do catálogo, lidas na F73 (`docs/PLAN-F73.md` §4). Quem expurga é sempre a
plataforma, o suporte do sistema: nenhum cargo de empresa apaga retenção.

| categoria (nome na ferramenta) | o que guarda de pessoa | quem alcança por sessão | o que o expurgo faz | o que muda depois |
|---|---|---|---|---|
| `import_correcoes` (`import_logs.correcoes`) | os nomes digitados nas correções do import | o admin da empresa (`/admin`) | esvazia a coluna | o histórico do import perde o "o que foi corrigido"; o log fica |
| `eventos_detalhe` (`eventos_admin.detalhe`) | o e-mail ou nome de quem foi convidado, o alvo da ação | o admin da empresa (Auditoria) | troca o detalhe por `{expurgado_em}` e só guarda as chaves de id e caminho que a checagem de backup órfão lê | o evento continua lá (quem fez, quando, de que tipo); o "de quem" some |
| `relatorios_dados` (`relatorios_gerados`) | os nomes de colaborador no relatório congelado | o membro da empresa; a porta pública, pela lista branca e sem pessoa | apaga a linha | o relatório sai da lista e da porta pública |
| `backups_migration` (sistema) | os valores de antes de um backfill de migration | ninguém por sessão (deny-all) | apaga as linhas | o rollback de uma fase antiga que consumiria esse par deixa de devolver o dado; a prévia avisa |
| `backups_import` (bucket `backups-import`) | a planilha inteira do import e o acervo de antes de um reset | o admin da empresa do caminho | apaga os objetos do prefixo da empresa até o corte | a restauração daquela operação (F54) deixa de existir; o caminho registrado no log continua |
| `snapshots` (bucket `snapshots` + `snapshots_empresa`) | a empresa inteira: o censo e os `.docx` | ninguém por sessão: só a plataforma e o service role | apaga o registro e os objetos até o corte, inclusive de empresa já removida | a restauração para aquela data deixa de existir |

## Como se apaga

O caminho é **Zona destrutiva › Rede de empresas › Expurgo de dados retidos** (só a plataforma): escolha *O que expurgar*, a *Empresa* e *Cortar por*, depois **Ver prévia** e **Expurgar…**. A tela chama
`previa_do_expurgo` e `expurgar_retidos` (migration `0264`).

1. **Escolha o corte.** Pode ser por categoria e data (tudo antes do dia escolhido) ou por titular (os registros que citam o
   texto, nas quatro categorias de linha). Um objeto do Storage não é lido por conteúdo. O titular sai dos snapshots pela poda
   e pelo expurgo por data.
2. **Leia a prévia.** Ela mostra quantas linhas e quantos objetos saem em cada categoria.
3. **Digite a contagem total.** É a confirmação. Se nesse meio-tempo alguém mudou o que seria apagado, a contagem não confere
   e nada sai.

A linha e o objeto dela saem juntos. A trilha (`retencao_expurgada`) fica na `eventos_admin` da empresa quando a categoria é
dela, e em `eventos_plataforma` quando a categoria é do sistema (`backups_migration`, `snapshots`). Ela leva a categoria, o
corte, as contagens e os ids, **nunca** conteúdo e **nunca** o nome do titular.

**O expurgo não guarda cópia.** As outras ferramentas destrutivas da casa fazem backup antes de apagar. Aqui a divergência é
de propósito: o objetivo é não guardar. A ata da F73 (`DECISOES.md`) registra a escolha.

## O que a ferramenta não alcança, e por quê

- **O cadastro vivo do colaborador** (`colaboradores`) é dado de operação: sem ele, o termo e a movimentação perdem o
  responsável. Quem corrige ou desativa um colaborador é o admin da empresa, na tela de sempre.
- **As movimentações** são a fonte da verdade: o estado do ativo, o estoque e os relatórios derivam delas. Uma movimentação
  lançada errada sai por `apagar_movimentacao`, na Zona destrutiva, com backup e trilha. Retenção não apaga movimentação.
- **Os termos `.docx` de responsabilidade em vigor** são o registro de quem está com o quê. Eles saem com a empresa, na
  remoção (abaixo), e não pelo expurgo.
- **As contas** (`auth.users`, `profiles`) seguem a regra da F69: só a plataforma apaga uma conta. Uma conta que ficou sem
  vínculo ativo em empresa nenhuma é banida, e depois pode ser apagada.
- **O que fica no provedor** (os logs do Supabase e da Vercel, os backups que o próprio provedor mantém) segue a política
  do provedor, fora do sistema.

## A empresa inteira

**Remover a empresa** (Zona destrutiva › Rede de empresas › Empresas do sistema › **Remover…**, `remover_empresa`, migration `0263`) apaga, numa
transação:

- todas as linhas do censo da empresa, que são as 25 tabelas de `censo_da_empresa()`;
- os objetos dela nos buckets `termos` e `backups-import`;
- o vínculo das contas que só tinham vínculo nela. Essas contas são banidas pela regra da F69.

Antes da remoção é obrigatório um snapshot `antes_de_remover` com menos de 30 minutos e o mesmo hash da empresa naquele
momento. **Esse snapshot fica guardado**: a remoção não apaga os snapshots da empresa, que só saem pelo expurgo (categoria
`snapshots`). Quem pede para apagar tudo pede duas coisas, nesta ordem: a remoção, depois o expurgo dos snapshots dela.

O procedimento (o nascimento, o snapshot, a restauração, o expurgo, a remoção, o rollback) está no
[`RUNBOOK-BANCO.md`](RUNBOOK-BANCO.md), Anexo F73.
