import { redirect } from 'next/navigation'
import { getOperador } from '@/lib/auth/acesso'
import { eDev, type PapelUsuario } from '@/lib/auth/papeis'
import { dominiosDaEmpresa, listarFiliaisParaVinculo, listarUsuarios } from '@/lib/queries/admin'
import { registrarFalha } from '@/lib/observabilidade'
import { EVENTOS_PAGE_SIZE, listarEventosAdmin } from '@/lib/queries/eventos-admin'
import { paginaNumerica } from '@/lib/url-params'
import { ConvidarUsuarioDialog } from '@/components/admin/convidar-usuario-dialog'
import { LinkAjuda } from '@/components/layout/link-ajuda'
import { AtivosPaginacao } from '@/components/ativos/ativos-paginacao'
import { AbasUsuarios, ABA_AUDITORIA, ABA_DOMINIOS } from '@/components/admin/usuarios/abas-usuarios'
import { DominiosDaEmpresa } from '@/components/admin/usuarios/dominios-da-empresa'
import { UsuariosTabela } from '@/components/admin/usuarios/usuarios-tabela'
import { AuditoriaFiltro } from '@/components/admin/usuarios/auditoria-filtro'
import { AuditoriaTabela } from '@/components/admin/usuarios/auditoria-tabela'
import { contextoDoApp, empresaDaSessao } from '@/lib/empresa/contexto'

// FLX-03 — título curto da aba (WCAG 2.4.2).
export const metadata = {
  title: 'Usuários',
}

// F60 · fato 17 — teto de execução ESCRITO, não herdado (ata da F60 em docs/DECISOES.md). Sem
// ele a rota fica com os 300 s da Vercel, e 300 s só acontece quando a conexão com o Supabase
// PENDURA (24/07/2026; o raciocínio inteiro está em relatorios/[filial]/page.tsx): 60 s troca
// cinco minutos de spinner por um erro rápido.
// O teto vale também para as Server Actions desta página (doc do Next: o `maxDuration` da
// página muda o de todas as actions usadas nela). Cada statement delas já para nos 8 s de
// `statement_timeout` do banco (fato 18), então o que decide é o LAÇO, e aqui não há laço
// que cresça com o acervo:
// convidar, gerar link, editar, status, encerrar sessões, trocar e-mail e apagar conta são
// uma RPC e/ou uma chamada à API de Auth cada, mais a trilha em `eventos_admin`.
export const maxDuration = 60

// /admin/usuarios (F21) — gestão de usuários de verdade: cargo, filiais de escrita,
// desativar/reativar, e a aba Auditoria com a trilha de `eventos_admin`.
//
// O gate de ADMIN está em admin/layout.tsx (rota) e em cada action (`exigirAdmin`), e as
// leituras sensíveis são fechadas pelo próprio Postgres (`eventos_admin` só é legível por
// quem é admin da empresa: `empresas_de_admin()`). Esta página não repete o gate — repete só o "tem sessão?", porque precisa do
// id do admin logado para as travas de autoproteção da UI.

type SearchParams = { [key: string]: string | string[] | undefined }

function primeiro(v: string | string[] | undefined): string | undefined {
  return typeof v === 'string' ? v : Array.isArray(v) ? v[0] : undefined
}

export default async function AdminUsuariosPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const eu = await getOperador()
  if (!eu) redirect('/login')

  const sp = await searchParams
  const abaPedida = primeiro(sp.aba)
  const aba = abaPedida === ABA_AUDITORIA ? 'auditoria' : abaPedida === ABA_DOMINIOS ? 'dominios' : 'usuarios'

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-1">
        <p className="text-sm text-muted-foreground">
          Quem tem acesso ao sistema, com que cargo e em que filiais pode registrar
          movimentações.
        </p>
        <LinkAjuda
          pagina="usuarios-e-senhas"
          rotulo="Ajuda sobre usuários, cargos e senhas de acesso"
        />
      </div>

      <AbasUsuarios aba={aba} />

      {aba === 'auditoria' ? (
        <SecaoAuditoria acao={primeiro(sp.acao) ?? null} page={paginaNumerica(primeiro(sp.page))} />
      ) : aba === 'dominios' ? (
        <SecaoDominios euPapel={eu.papel} />
      ) : (
        <SecaoUsuarios euId={eu.id} euPapel={eu.papel} />
      )}
    </div>
  )
}

// F22 — o CARGO do autor desce junto com o id. Sem ele a árvore não distingue um
// Administrador de um Desenvolvedor: ofereceria ao admin o cargo "Desenvolvedor" no convite e
// os botões de uma linha dev (que o banco recusa), e esconderia do dev a gestão avançada que
// só ele tem. `getOperador()` é memoizado por request, então o cargo não custa uma consulta a
// mais — ele já foi lido ali em cima.
async function SecaoUsuarios({ euId, euPapel }: { euId: string; euPapel: PapelUsuario }) {
  // F70: a empresa ESCOLHIDA da sessão (decisão 5) — a lista, as filiais e o campo "empresaDoRender" dos diálogos. O NOME
  // vem do contexto (memoizado no request): a confirmação de apagar conta diz em qual empresa ela será apagada.
  const empresa = await empresaDaSessao()
  const desfecho = await contextoDoApp()
  const empresaNome = desfecho.tipo === 'ok' ? desfecho.contexto.escolhida.nome : ''
  // F70C (D8): os domínios aceitos DESTA empresa, do banco, descem por prop ao convite e à troca de e-mail. Falhou a leitura
  // → o convite não aparece (o aviso diz por quê); supor "vazia" diria "sem domínio", e supor a WAP seria o espelho de antes.
  const [{ usuarios, avisoAuth }, filiais, dominios] = await Promise.all([
    listarUsuarios(empresa),
    listarFiliaisParaVinculo(empresa),
    lerDominiosDaTela(empresa),
  ])
  const ativos = usuarios.filter((u) => u.ativo).length

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground tabular-nums">
          {ativos} com acesso ativo
          {usuarios.length > ativos && ` · ${usuarios.length - ativos} desativado(s)`}
        </p>
        {dominios ? (
          <ConvidarUsuarioDialog filiais={filiais.filter((f) => f.ativo)} empresaId={empresa} dominios={dominios} />
        ) : (
          <p className="text-sm text-destructive">{MSG_DOMINIOS_INDISPONIVEIS}</p>
        )}
      </div>

      {/* O `catch {}` vazio de antes escondia a falha do Auth e mostrava e-mail em branco
          como se a pessoa não tivesse e-mail. Com cargo e banimento na mesma tela, a falha
          silenciosa passaria a esconder coisa pior — então ela virou aviso visível. */}
      {avisoAuth && (
        <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          {avisoAuth}
        </p>
      )}

      <UsuariosTabela
        usuarios={usuarios}
        filiais={filiais}
        euId={euId}
        euPapel={euPapel}
        empresaId={empresa}
        empresaNome={empresaNome}
        dominios={dominios}
        // F29/ADM-02a — com o Auth fora do ar, `ultimoAcesso` vem null para TODO
        // MUNDO; sem este sinal a tabela acusaria a equipe inteira de nunca ter
        // entrado, bem embaixo do aviso que diz que a leitura falhou.
        authIndisponivel={Boolean(avisoAuth)}
      />
    </div>
  )
}

const MSG_DOMINIOS_INDISPONIVEIS =
  'Não foi possível ler os domínios de e-mail aceitos por esta empresa agora. Recarregue a página.'

async function lerDominiosDaTela(empresa: string): Promise<string[] | null> {
  try {
    return await dominiosDaEmpresa(empresa)
  } catch (err) {
    registrarFalha({ escopo: 'admin.usuarios-dominios', erro: err })
    return null
  }
}

// F70C (PLAN-F70C D10) — a aba Domínios: o administrador vê a lista; o suporte do sistema (cargo dev, só da plataforma
// desde a F69B) acrescenta e retira. A recusa de verdade é do banco.
async function SecaoDominios({ euPapel }: { euPapel: PapelUsuario }) {
  const empresa = await empresaDaSessao()
  const dominios = await lerDominiosDaTela(empresa)
  if (!dominios) {
    return (
      <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
        {MSG_DOMINIOS_INDISPONIVEIS}
      </p>
    )
  }
  return <DominiosDaEmpresa dominios={dominios} empresaId={empresa} podeGerir={eDev(euPapel)} />
}

async function SecaoAuditoria({ acao, page }: { acao: string | null; page: number }) {
  // F70: a trilha e as filiais são as da empresa ESCOLHIDA da sessão.
  const empresa = await empresaDaSessao()
  const [eventos, filiais] = await Promise.all([
    listarEventosAdmin({ empresaId: empresa, acao, page, pageSize: EVENTOS_PAGE_SIZE }),
    listarFiliaisParaVinculo(empresa),
  ])

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Convites, mudanças de cargo e de filiais, desativações, senhas de acesso e imports —
          quem fez, quando e sobre quem. A trilha não se edita nem se apaga.
        </p>
        <AuditoriaFiltro acao={acao} />
      </div>

      {eventos.total === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          {acao
            ? 'Nenhum evento com essa ação ainda.'
            : 'Nenhuma ação administrativa registrada ainda. A trilha começa a partir da F21 — o que aconteceu antes não tem registro.'}
        </p>
      ) : (
        <>
          <AuditoriaTabela linhas={eventos.linhas} filiais={filiais} />
          <AtivosPaginacao
            page={eventos.page}
            pageSize={eventos.pageSize}
            total={eventos.total}
          />
        </>
      )}
    </div>
  )
}
