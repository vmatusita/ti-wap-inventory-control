import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json } from '@/lib/types/database'
import type { JsonSerializavel } from '@/lib/supabase/json'

// A PORTA ÚNICA DE RPC (F58 · Frente B · Decisão 1).
//
// Toda chamada de função do banco em `src/**` passa por `chamarRpc`. Antes da F58 eram 37
// `.rpc(` espalhados, e o tipo do que entrava e saía era o do GERADOR — que mente nos dois
// sentidos:
//
//  · no ARGUMENTO, ele não distingue "aceita NULL" de "não aceita". As funções da Zona
//    destrutiva recebem `p_filial smallint`, não são `strict`, e tratam `p_filial is null` como o
//    alcance GLOBAL; o gerador emite `p_filial: number`. Até a F58 isso era calado por casts —
//    `filialParaRpc` (`as unknown as number`, com a história inteira no cabeçalho) e mais três
//    iguais escritos à mão (`conflitos.ts`, os dois `dev-destrutivo.ts`). (Até a F60 as sete
//    `rel_*` de relatório tinham o mesmo NULL de domínio — o consolidado —; a F60 as trocou pelas
//    `rel_*_filiais`, com a lista `p_filiais` OBRIGATÓRIA, e elas saíram deste mapa: `null` num
//    recorte de relatório deixou de compilar);
//  · no RETORNO, ele tipa toda coluna de `returns table (…)` e todo escalar como NÃO-NULOS.
//    `rel_estoque_asof_filiais` devolve `colaborador`/`setor` NULL para ativo sem detentor, e
//    `rotulo_de_ambiente()` devolve NULL em produção (até a F72B, o exemplo era `papel_atual()`, que a
//    `0258` derrubou) — o tipo gerado diz que não.
//
// A porta corrige as duas mentiras NUM LUGAR SÓ, por MAPAS NOMINAIS — função × parâmetro (ou
// coluna) × motivo × evidência —, e `rpc-mapas-sql.test.ts` confere cada entrada contra o CORPO
// VIVO da função (o último `create or replace` nas migrations). Nada é alargado por atacado:
// um `null` num parâmetro fora do mapa continua sendo erro de compilação, e o consumidor que
// supunha não-nula uma coluna do mapa passa a não compilar — que é o conserto aparecendo.
//
// POR QUE DEVOLVE O BUILDER, E NÃO A PROMESSA RESOLVIDA (fato 4 da ordem): `relatorios/itens.ts`
// põe três builders num `Promise.all`, e `relatorios/estoque.ts` encadeia
// `.order('ativo_id').range(from, to)` no builder de `rel_estoque_asof_filiais` dentro de
// `paginarTodos`. `.single()`/`.maybeSingle()` continuam disponíveis.
//
// ⚠ `.returns<>()` É DE PROPÓSITO, contra o aviso de depreciação da lib. É a ÚNICA forma de
// trocar o tipo do resultado PRESERVANDO o builder: `.returns()` de `PostgrestTransformBuilder`
// devolve um `PostgrestTransformBuilder` (com `.order()`/`.range()`), e o `.overrideTypes()` que
// o JSDoc recomenda só existe em `PostgrestBuilder` — devolve um builder TERMINAL, e o
// `.order().range()` do as-of deixaria de compilar no call-site, não aqui. Medido na exploração
// da F58 (`@supabase/postgrest-js` 2.112.4, `index.d.mts` linhas 852, 951 e 1735). O que se perde
// são os filtros (`.eq()`, `.in()`…), que nenhuma chamada de RPC usa.
//
// ONDE MORA, E POR QUE SEM `server-only`: o módulo é só tipo mais uma linha de runtime, não
// carrega `select` nem nome de coluna de tabela, e precisa ser importável por
// `scripts/manutencao/validar-truncamento.ts` e pelo conferidor de formas, que rodam por `tsx`.

type Funcoes = Database['public']['Functions']

/** O nome de toda função que o `database.ts` conhece. */
export type NomeRpc = keyof Funcoes

/** Uma entrada de mapa: o PORQUÊ, e o trecho do corpo vivo que o prova. */
/**
 * Uma entrada de mapa: o PORQUÊ, e o trecho do corpo vivo que o prova. `repasse` (só em argumento): a função só REPASSA o
 * parâmetro a outra função do mapa, e a evidência é a chamada — quem prova o domínio é a entrada daquela (F73).
 */
export type EntradaDeMapa = { readonly motivo: string; readonly evidencia: string; readonly repasse?: string }

// ---------------------------------------------------------------------------
// 1. ARGUMENTOS que o app passa NULL de propósito — e a função aceita como VALOR DE DOMÍNIO
// ---------------------------------------------------------------------------

// ⚠ F60 — O RECORTE DOS RELATÓRIOS NÃO MORA MAIS AQUI, e a ausência é a regra. Até a F59 as sete
// `rel_*` apontavam para uma constante `RECORTE_DO_RELATORIO` (NULL em `p_filial` = o consolidado).
// As substitutas (`rel_*_filiais`, migration 0143) recebem `p_filiais smallint[]` e NÃO tratam o
// nulo como domínio — NULL e `'{}'` dão zero linhas —, então nenhuma delas pode estar neste mapa:
// `chamarRpc(client, 'rel_resumo_filiais', { p_filiais: null, … })` não compila
// (`linhas-tipos.test.ts` prova), e o consolidado é a LISTA de todas as filiais, montada num lugar
// só (`recorteDeFiliais`, `src/lib/queries/relatorios/recorte-filiais.ts`). Uma `rel_*` que voltar a
// este mapa estaria declarando um nulo que significa "tudo" — a forma que a F60 existe para proibir
// (a trava de recorte, `rpcs-recorte-sql.test.ts`, a reprovaria de qualquer jeito no corpo).

/** O alcance da Zona destrutiva (F23): NULL em `p_filial` é o "tudo" — desde a F67, de UMA empresa. */
const ALCANCE_DO_RESET = {
  p_filial: {
    motivo: 'NULL é o "tudo" da Zona destrutiva — todas as filiais DA EMPRESA informada (F67) —, escolhido na tela do dev',
    evidencia: 'p_filial is null or',
  },
} as const satisfies Record<string, EntradaDeMapa>

/** F73 (0264): a regra do corte do expurgo — DATA ou TITULAR (um dos dois), e o sistema sem empresa. */
const CORTE_DO_EXPURGO_REGRA = {
  p_empresa: {
    motivo: 'NULL é a categoria de SISTEMA (backups_migration, sem empresa); nas outras a empresa é obrigatória',
    evidencia: 'if p_empresa is not null then',
  },
  p_ate: {
    motivo: 'NULL é "o corte é pelo titular": data de corte OU nome do titular, um dos dois',
    evidencia: 'if (p_ate is null) = (v_tit is null) then',
  },
  p_titular: {
    motivo: 'NULL (ou vazio) é "o corte é pela data": data de corte OU nome do titular, um dos dois',
    evidencia: "coalesce(p_titular, '')",
  },
} as const satisfies Record<string, EntradaDeMapa>

/** F73 (0264): prévia e expurgo REPASSAM os três argumentos à regra (alvos_do_expurgo) — a evidência é o repasse. */
const CORTE_DO_EXPURGO_REPASSE = {
  p_empresa: { motivo: 'repassa a alvos_do_expurgo, que trata NULL como a categoria de sistema', evidencia: 'public.alvos_do_expurgo(p_empresa, p_categoria, p_ate, p_titular)', repasse: 'alvos_do_expurgo' },
  p_ate: { motivo: 'repassa a alvos_do_expurgo, que trata NULL como "o corte é pelo titular"', evidencia: 'public.alvos_do_expurgo(p_empresa, p_categoria, p_ate, p_titular)', repasse: 'alvos_do_expurgo' },
  p_titular: { motivo: 'repassa a alvos_do_expurgo, que trata NULL como "o corte é pela data"', evidencia: 'public.alvos_do_expurgo(p_empresa, p_categoria, p_ate, p_titular)', repasse: 'alvos_do_expurgo' },
} as const satisfies Record<string, EntradaDeMapa>

type MapaDeArgumentos = {
  readonly [N in NomeRpc]?: { readonly [P in keyof Funcoes[N]['Args']]?: EntradaDeMapa }
}

export const ARGUMENTOS_ANULAVEIS = {
  previa_reset: ALCANCE_DO_RESET,
  resetar_acervo: ALCANCE_DO_RESET,
  resetar_itens: ALCANCE_DO_RESET,
  apagar_ativos_conflito_filiais: {
    p_backup_path: {
      motivo:
        'NULL é "sem arquivo": até 25 ativos o backup vai inline no evento, e só acima disso a função exige o caminho',
      evidencia: "coalesce(p_backup_path, '')",
    },
  },
  // F73 (0261) — o semanal (a rotina agendada) e o antes_de_restaurar (o restaurador) NÃO têm pedido: NULL é o valor
  // OBRIGATÓRIO nesses ramos; só sob_demanda e antes_de_remover levam o id de pedir_snapshot.
  registrar_snapshot: {
    p_pedido: {
      motivo: 'NULL é o pedido obrigatório do snapshot semanal e do antes_de_restaurar (não nascem de um clique da plataforma)',
      evidencia: 'if p_pedido is not null then',
    },
  },
  // F73 (0264) — o expurgo é por DATA de corte OU por TITULAR (um dos dois: o outro vai NULL), e a categoria de SISTEMA
  // (backups_migration) é sem empresa. A regra mora em alvos_do_expurgo; prévia e expurgo REPASSAM os três argumentos.
  alvos_do_expurgo: CORTE_DO_EXPURGO_REGRA,
  previa_do_expurgo: CORTE_DO_EXPURGO_REPASSE,
  expurgar_retidos: CORTE_DO_EXPURGO_REPASSE,
} as const satisfies MapaDeArgumentos

// ---------------------------------------------------------------------------
// 2. RETORNOS que o corpo vivo devolve NULL e o gerador tipou como não-nulos
// ---------------------------------------------------------------------------

type MapaDeColunas = {
  readonly [N in NomeRpc]?: Funcoes[N]['Returns'] extends readonly (infer L)[]
    ? { readonly [C in keyof L]?: EntradaDeMapa }
    : never
}

export const COLUNAS_DE_RETORNO_ANULAVEIS = {
  // F60 (0143) — a chave e as evidências migraram 1:1 do as-of velho (`0134`) para o corpo novo, por
  // lateral: o `status_tem_detentor` passou a ser calculado uma vez por linha (a lateral `d`), e o
  // `when u.tipo is null then null` não existe mais (o `cross join lateral` já não produz linha sem
  // movimentação efetiva).
  rel_estoque_asof_filiais: {
    colaborador: {
      motivo: 'ativo em estado SEM detentor (estoque, triagem…) devolve o detentor NULL na data pedida',
      evidencia: 'when not d.tem_detentor then null',
    },
    setor: {
      motivo:
        'mesma regra do colaborador (sem detentor, sem setor), e o setor lido do retrato anterior sai NULL quando o retrato não o tem',
      evidencia: "else u.snapshot_anterior ->> 'setor'",
    },
    marca: {
      motivo: '`ativos.marca` é anulável e sai direto na linha',
      evidencia: 'a.marca',
    },
    modelo: {
      motivo: '`ativos.modelo` é anulável e sai direto na linha',
      evidencia: 'a.modelo',
    },
  },
  // F60 (0143) — o saldo em DOIS NÍVEIS: a linha do NÍVEL DO TOTAL do recorte sai com `filial_id`
  // NULL (o gerador tipa a coluna de `returns table` como não-nula). Quem lê escolhe o nível pelo
  // nulo — `queries/itens.ts` e `relatorios/itens.ts`.
  rel_saldo_itens_filiais: {
    filial_id: {
      motivo:
        'o nível do TOTAL do recorte (uma linha por item) sai com filial_id NULL, ao lado das linhas por filial',
      evidencia: 'select null::smallint where exists (select 1 from alvo)',
    },
  },
  devolver_ao_fornecedor: {
    substituto_id: {
      motivo: 'sem substituto a coluna OUT nunca é atribuída — o caminho NORMAL de "devolver sem troca"',
      evidencia: "if p_substituto is not null and jsonb_typeof(p_substituto) = 'object' then",
    },
    substituto_mov_id: {
      motivo: 'mesma regra do substituto_id',
      evidencia: "if p_substituto is not null and jsonb_typeof(p_substituto) = 'object' then",
    },
  },
  // F69 (0219) — as leituras de conta por empresa. O gerador tipa toda coluna de `returns table` como não-nula; estas
  // saem NULL em casos normais.
  conta_por_email: {
    conta_id: {
      motivo: 'sem conta com o e-mail, a linha única sai com conta_id NULL (existe = false)',
      evidencia: 'return query select false, null::uuid, false, null::public.papel_usuario, null::boolean',
    },
    papel_aqui: {
      motivo: 'quem não é membro DESTA empresa (ou não tem conta) sai sem cargo daqui — o de outra empresa nunca sai',
      evidencia: 'null::public.papel_usuario',
    },
    ativo_aqui: {
      motivo: 'mesma regra do papel_aqui: a situação é só a desta empresa',
      evidencia: 'null::public.papel_usuario, null::boolean',
    },
    nunca_entrou: {
      motivo: 'sem conta não há último acesso para perguntar',
      evidencia: 'false, false, false, null::boolean, v_dominio',
    },
  },
  // F73 (0262) — a empresa que ainda não teve snapshot nenhum
  empresas_da_plataforma: {
    ultimo_snapshot: {
      motivo: 'a empresa recém-nascida (ou sem rotina ainda) não tem snapshot registrado: o max() de nenhuma linha é NULL',
      evidencia: '(select max(s.criado_em) from public.snapshots_empresa s where s.empresa_ref = e.id)',
    },
  },
  contas_da_empresa: {
    email: {
      motivo: 'o membro cujo perfil não tem linha em auth.users (conta fora do Auth) sai sem e-mail pelo left join',
      evidencia: 'left join auth.users u on u.id = p.id',
    },
    ultimo_acesso: {
      motivo: 'quem nunca entrou (convite gerado e não usado) tem last_sign_in_at NULL',
      evidencia: 'u.last_sign_in_at',
    },
  },
  senhas_acesso_da_empresa: {
    ultimo_uso: {
      motivo: '`senhas_acesso.ultimo_uso` é NULL até o primeiro uso da senha',
      evidencia: 's.ultimo_uso',
    },
  },
  // F70C (0247) — as contas do suporte do sistema (o card do /dev). Mesmas razões de `contas_da_empresa`, mais o nome.
  contas_da_plataforma: {
    nome: {
      motivo: '`profiles.nome` é anulável: o perfil nasce sem nome e só o ganha quando a pessoa define a senha',
      evidencia: 'pa.profile_id, p.nome, u.email::text',
    },
    email: {
      motivo: 'a conta cujo perfil não tem linha em auth.users sai sem e-mail pelo left join',
      evidencia: 'left join auth.users u on u.id = pa.profile_id',
    },
    ultimo_acesso: {
      motivo: 'quem nunca entrou tem last_sign_in_at NULL',
      evidencia: 'u.last_sign_in_at',
    },
  },
  // F70B (0238) — o contexto com a marca. `empresas.cor_acento` é anulável (0152): a empresa sem cor usa o padrão do produto
  // (a derivação de `identidade/cor.ts` cai no `#eda100`). As outras oito colunas saem de colunas NOT NULL ou de expressões
  // que nunca dão NULL (o `= any (…)` do termo com o id não nulo).
  contexto_com_marca: {
    cor_acento: {
      motivo: '`empresas.cor_acento` é anulável (0152): a empresa sem cor própria fica com o padrão do produto',
      evidencia: 'm.sigla, m.cor_acento, m.patrimonio_digitos',
    },
  },
} as const satisfies MapaDeColunas

/** RPCs cujo retorno ESCALAR pode ser NULL. */
export const ESCALARES_ANULAVEIS = {
  empresa_da_filial: {
    motivo: 'filial que não existe (ou que a RLS de quem pede não mostra) não tem empresa: o select sql devolve NULL',
    evidencia: 'from public.filiais f where f.id = p_filial',
  },
  ultima_migracao_aplicada: {
    motivo: 'banco sem a tabela de histórico de migrations (ou vazia) devolve NULL',
    evidencia: 'when undefined_table then return null',
  },
  // F70C (0246) — a releitura do login desejado: NULO = "a regra não se mexe nesta conta" (perfil arquivado ou sem perfil;
  // o alvo tem linha aqui, então nunca é "sem membership", e a plataforma não está em membros)
  login_bloqueado_desejado: {
    motivo:
      'a regra (login_bloqueio_desejado) devolve NULL para a conta sem perfil ou com o perfil arquivado — a reconciliação para sem escrever',
    evidencia: 'return public.login_bloqueio_desejado(p_alvo);',
  },
  rotulo_de_ambiente: {
    motivo: 'produção não tem linha em public.ambiente — o select sql devolve NULL',
    evidencia: 'from public.ambiente a order by a.rotulo limit 1',
  },
  // F71 (0248) — a partir de quando a empresa vê as versões: NULO = "a lista inteira" (a empresa de ORIGEM, a primeira
  // criada — ela usou o sistema antes da camada de empresa). Nunca "sem acesso": quem não pode ler recebe 42501.
  versoes_visiveis_desde: {
    motivo: 'a empresa de origem (a primeira criada) vê a lista inteira: a função devolve NULL para ela, e a data de criação para as outras',
    evidencia: 'if v_origem = p_empresa then return null;',
  },
} as const satisfies { readonly [N in NomeRpc]?: EntradaDeMapa }

// ---------------------------------------------------------------------------
// 3. Os tipos da porta
// ---------------------------------------------------------------------------

type ParametroAnulavel<N extends NomeRpc> = N extends keyof typeof ARGUMENTOS_ANULAVEIS
  ? keyof (typeof ARGUMENTOS_ANULAVEIS)[N]
  : never

/** `Json` no argumento vira `JsonSerializavel` — ver `src/lib/supabase/json.ts`. */
type ArgumentoDaPorta<T> = [Json] extends [NonNullable<T>]
  ? [NonNullable<T>] extends [Json]
    ? JsonSerializavel | Extract<T, undefined>
    : T
  : T

/** Os argumentos da função N como a porta os aceita. */
export type ArgumentosDaPorta<N extends NomeRpc> = {
  [P in keyof Funcoes[N]['Args']]: P extends ParametroAnulavel<N>
    ? ArgumentoDaPorta<Funcoes[N]['Args'][P]> | null
    : ArgumentoDaPorta<Funcoes[N]['Args'][P]>
}

type ColunaAnulavel<N extends NomeRpc> = N extends keyof typeof COLUNAS_DE_RETORNO_ANULAVEIS
  ? keyof (typeof COLUNAS_DE_RETORNO_ANULAVEIS)[N]
  : never

type LinhaDaPorta<N extends NomeRpc, L> = {
  [C in keyof L]: C extends ColunaAnulavel<N> ? L[C] | null : L[C]
}

/** O resultado da função N como a porta o entrega — com as mentiras do mapa corrigidas. */
export type ResultadoDaPorta<N extends NomeRpc> = N extends keyof typeof ESCALARES_ANULAVEIS
  ? Funcoes[N]['Returns'] | null
  : Funcoes[N]['Returns'] extends readonly (infer L)[]
    ? LinhaDaPorta<N, L>[]
    : Funcoes[N]['Returns']

type Resto<N extends NomeRpc> = [Funcoes[N]['Args']] extends [never]
  ? []
  : [argumentos: ArgumentosDaPorta<N>]

/**
 * Chama a função `nome` do banco — a ÚNICA forma de chamar RPC em `src/**`
 * (`rpc-unica-porta.test.ts`). Devolve o BUILDER: dá para `await`, pôr num `Promise.all` e
 * encadear `.order()`/`.range()`/`.single()`.
 */
export function chamarRpc<N extends NomeRpc>(
  client: SupabaseClient<Database>,
  nome: N,
  ...resto: Resto<N>
) {
  // O ÚNICO cast de argumento de RPC do sistema. Ele existe porque o tipo gerado é mais
  // estreito que a função real nas entradas dos mapas acima — e só nelas; o valor não muda.
  const argumentos = resto[0] as Funcoes[N]['Args'] | undefined
  return client.rpc(nome, argumentos).returns<ResultadoDaPorta<N>>()
}
