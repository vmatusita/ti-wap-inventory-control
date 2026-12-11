// O CENSO DA EMPRESA — o espelho TS de `public.censo_da_empresa()` (F73 · PLAN-F73 D1).
//
// O snapshot, a restauração, a remoção e o hash por empresa percorrem a MESMA lista de tabelas, na ordem de INSERÇÃO (o
// pai antes do filho; a remoção é a inversa). A fonte é a função do banco (`0259`); esta constante é a cópia que o
// servidor e o restaurador usam para ler o arquivo do snapshot sem perguntar ao banco. `censo.test.ts` reprova quando
// as duas divergem, ou quando o `database.ts` ganha uma tabela com `empresa_id` fora daqui; no banco vivo,
// `conferir_censo()` faz o snapshot, a restauração e a remoção RECUSAREM (F73_CENSO) nesse caso.
//
// Módulo puro, sem `server-only`: o restaurador (`scripts/db/restaurar-empresa.ts`) roda por `tsx`.

export type TabelaDoCenso = {
  /** A posição na ordem de inserção (1 = a raiz). */
  readonly ordem: number
  readonly tabela: string
  /** `false` só para a sessão efêmera da porta: a restauração e a remoção a apagam, o snapshot não a leva. */
  readonly noSnapshot: boolean
}

export const CENSO_DA_EMPRESA: readonly TabelaDoCenso[] = [
  { ordem: 1, tabela: 'empresas', noSnapshot: true },
  { ordem: 2, tabela: 'empresa_dominios', noSnapshot: true },
  { ordem: 3, tabela: 'filiais', noSnapshot: true },
  { ordem: 4, tabela: 'motivos', noSnapshot: true },
  { ordem: 5, tabela: 'tipos_item', noSnapshot: true },
  { ordem: 6, tabela: 'import_prefixos_patrimonio', noSnapshot: true },
  { ordem: 7, tabela: 'import_termos_categoria', noSnapshot: true },
  { ordem: 8, tabela: 'import_termos_estado', noSnapshot: true },
  { ordem: 9, tabela: 'membros', noSnapshot: true },
  { ordem: 10, tabela: 'senhas_acesso', noSnapshot: true },
  { ordem: 11, tabela: 'sessoes_visualizador', noSnapshot: false },
  { ordem: 12, tabela: 'eventos_admin', noSnapshot: true },
  { ordem: 13, tabela: 'kits_modelos', noSnapshot: true },
  { ordem: 14, tabela: 'colaboradores', noSnapshot: true },
  { ordem: 15, tabela: 'itens', noSnapshot: true },
  { ordem: 16, tabela: 'unidades_apelidos', noSnapshot: true },
  { ordem: 17, tabela: 'operador_filiais', noSnapshot: true },
  { ordem: 18, tabela: 'import_logs', noSnapshot: true },
  { ordem: 19, tabela: 'relatorios_gerados', noSnapshot: true },
  { ordem: 20, tabela: 'ativos', noSnapshot: true },
  { ordem: 21, tabela: 'movimentacoes', noSnapshot: true },
  { ordem: 22, tabela: 'anotacoes', noSnapshot: true },
  { ordem: 23, tabela: 'pendencias_item', noSnapshot: true },
  { ordem: 24, tabela: 'lancamentos_item', noSnapshot: true },
  { ordem: 25, tabela: 'termos_gerados', noSnapshot: true },
]

/**
 * O que o arquivo do snapshot NÃO traz, por escrito (vai no `nao_incluido` do manifesto). O mesmo texto do
 * `snapshot_da_empresa()` (`0261`): quem restaura lê aqui o que não volta.
 */
export const NAO_INCLUIDO_NO_SNAPSHOT: readonly { readonly tabela: string; readonly motivo: string }[] = [
  {
    tabela: 'sessoes_visualizador',
    motivo: 'sessão efêmera da porta pública; a restauração e a remoção a apagam',
  },
  {
    tabela: 'auth.users',
    motivo: 'as contas são do sistema: um vínculo de conta que não existe mais é pulado e listado',
  },
  { tabela: 'profiles', motivo: 'o perfil é da conta, não da empresa' },
]

/** As tabelas cujas linhas o snapshot leva, na ordem de inserção. */
export function tabelasDoSnapshot(): string[] {
  return CENSO_DA_EMPRESA.filter((t) => t.noSnapshot).map((t) => t.tabela)
}
