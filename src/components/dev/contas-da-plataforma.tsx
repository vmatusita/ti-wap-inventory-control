import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, formatDateTime } from '@/lib/format'
import type { ContaDaPlataforma } from '@/lib/queries/dev'

// Card "Contas do suporte do sistema" da /dev (F70C, 09/12/2026 — PLAN-F70C D14). Server Component, SÓ LEITURA: sem botão,
// sem formulário, sem action. Conceder ou tirar o acesso da plataforma é feito por migration (RUNBOOK-BANCO, Anexo F69B);
// a tela só mostra quem o tem. O tipo entra por `import type` (o módulo de queries é `server-only`).
export function ContasDaPlataforma({
  resultado,
}: {
  resultado: { ok: true; contas: ContaDaPlataforma[] } | { ok: false; erro: string }
}) {
  return (
    <div className="space-y-3">
      <p className="max-w-prose text-sm text-muted-foreground">
        Conceder ou tirar o acesso do suporte do sistema é feito por migration (RUNBOOK-BANCO, Anexo F69B), nunca por esta
        tela.
      </p>

      {!resultado.ok ? (
        <p className="rounded-md border border-callout-atencao-borda bg-callout-atencao p-2.5 text-sm text-callout-atencao-texto">
          {resultado.erro}
        </p>
      ) : resultado.contas.length === 0 ? (
        <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
          Nenhuma conta do suporte do sistema.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead>Último acesso</TableHead>
                <TableHead>Login</TableHead>
                <TableHead>Desde</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {resultado.contas.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">
                    {c.nome ?? <span className="italic text-muted-foreground">sem nome</span>}
                  </TableCell>
                  <TableCell className="break-all">
                    {c.email ?? <span className="italic text-muted-foreground">sem conta de login</span>}
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {c.ultimoAcesso ? formatDateTime(c.ultimoAcesso) : 'nunca'}
                  </TableCell>
                  <TableCell>{c.banido ? 'bloqueado' : 'liberado'}</TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">{formatDate(c.desde)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
