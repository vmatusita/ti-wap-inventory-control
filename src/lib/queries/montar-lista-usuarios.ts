// A MONTAGEM da lista de usuários de Administração › Usuários, PURA (F69): os membros DA EMPRESA × os perfis vivos ×
// os vínculos × as contas (e-mail, último acesso, bloqueio de login — `contas_da_empresa`). Separada de
// `queries/admin.ts` porque ali TODA função exportada recebe `empresaId` (`fronteira-admin.test.ts`); esta não lê nada —
// só junta o que a query leu. É também o que a régua da lista de usuários (F69) confere por fora.
import 'server-only'
import type { PapelUsuario } from '@/lib/auth/papeis'

export type UsuarioAdmin = {
  id: string
  nome: string | null
  email: string | null
  created_at: string
  /** O cargo NESTA empresa (`membros.papel`). */
  papel: PapelUsuario
  /** A situação NESTA empresa (`membros.ativo`): false = desativado aqui (não lê nem escreve, no request seguinte). */
  ativo: boolean
  /** Os vínculos CRUS de `operador_filiais` nesta empresa (ids). Só o cargo Operador usa. */
  vinculos: number[]
  /**
   * A CONTA está bloqueada no Supabase Auth (não consegue LOGAR em empresa nenhuma). `null` = não foi possível saber
   * (ver `avisoAuth`). Desde a F69 o bloqueio só entra quando a conta fica sem vínculo ativo em empresa nenhuma.
   */
  banido: boolean | null
  /**
   * `auth.users.last_sign_in_at`: quando a pessoa entrou pela última vez. `null` = NUNCA entrou (convite gerado e não
   * usado) OU a leitura das contas falhou (`avisoAuth`).
   */
  ultimoAcesso: string | null
  /**
   * A conta tem vínculo ATIVO em OUTRA empresa (só o booleano — nunca qual). É por isso que um usuário desativado AQUI
   * pode continuar com o login liberado (o bloqueio de login é da conta). `null` = não foi possível saber.
   */
  ativoEmOutraEmpresa: boolean | null
}

export type ListaUsuarios = {
  usuarios: UsuarioAdmin[]
  /**
   * Aviso quando a leitura das contas (e-mail, último acesso, bloqueio) falhou: essas colunas ficam INDETERMINADAS na
   * tela. Cargo, filiais e situação vêm do banco e estão corretos.
   */
  avisoAuth: string | null
}

/** A montagem da lista, PURA — a mesma que a régua da lista de usuários (F69) refaz por fora para conferir. */
export function montarListaUsuarios(entrada: {
  /** F70C: `encerrado_em` não nulo = tirado da empresa — não aparece na lista (a linha fica para o "Quem fez"). */
  membros: readonly { profile_id: string; papel: PapelUsuario; ativo: boolean; encerrado_em: string | null }[]
  perfis: readonly { id: string; nome: string | null; created_at: string }[]
  vinculos: readonly { usuario_id: string; filial_id: number }[]
  contas:
    | readonly {
        id: string
        email: string | null
        ultimo_acesso: string | null
        banido: boolean
        ativo_em_outra_empresa: boolean
      }[]
    | null
}): ListaUsuarios {
  const membroPorPerfil = new Map(entrada.membros.filter((m) => !m.encerrado_em).map((m) => [m.profile_id, m]))
  const contaPorId = new Map((entrada.contas ?? []).map((c) => [c.id, c]))
  const vinculosPorUsuario = new Map<string, number[]>()
  for (const v of entrada.vinculos) {
    const lista = vinculosPorUsuario.get(v.usuario_id)
    if (lista) lista.push(v.filial_id)
    else vinculosPorUsuario.set(v.usuario_id, [v.filial_id])
  }
  const aviso = entrada.contas
    ? null
    : 'Não foi possível consultar as contas de acesso agora: as colunas E-mail e o aviso de login bloqueado podem estar incompletos. Cargo, filiais e situação vêm do banco e estão corretos.'
  // do mais RECENTE para o mais antigo (F29/ADM-03b): quem o admin procura logo depois de convidar é o recém-criado
  const perfis = [...entrada.perfis].sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0))
  const usuarios = perfis.flatMap((p) => {
    const membro = membroPorPerfil.get(p.id)
    if (!membro) return []
    const conta = contaPorId.get(p.id)
    return [{
      id: p.id,
      nome: p.nome,
      email: conta?.email ?? null,
      created_at: p.created_at,
      papel: membro.papel,
      ativo: membro.ativo,
      vinculos: (vinculosPorUsuario.get(p.id) ?? []).sort((a, b) => a - b),
      banido: aviso ? null : (conta?.banido ?? false),
      ultimoAcesso: conta?.ultimo_acesso ?? null,
      ativoEmOutraEmpresa: aviso ? null : (conta?.ativo_em_outra_empresa ?? false),
    }]
  })
  return { usuarios, avisoAuth: aviso }
}
