'use client'

import { useRef, useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ConfirmacaoDigitada } from '@/components/layout/confirmacao-digitada'
import {
  expurgarRetidos,
  nascerEmpresa,
  pedirSnapshotSobDemanda,
  previaDoExpurgo,
  removerEmpresa,
} from '@/lib/actions/rede-empresas'
// Só o TIPO vem do módulo de leitura (um 'use client' nunca importa função de `lib/queries/`): a lista chega por PROP.
import type { EmpresaDaPlataforma } from '@/lib/queries/rede-empresas'
import { formatDateTime } from '@/lib/format'
import {
  CATEGORIAS_DO_EXPURGO,
  ROTULO_DA_CATEGORIA,
  categoriaAceitaTitular,
  categoriaDeSistema,
  confereDigitado,
  fraseDoExpurgo,
  type CategoriaDoExpurgo,
} from '@/lib/validators/rede-empresas'

// O painel da REDE DO PILOTO na Zona destrutiva (F73): as empresas do sistema e as quatro ferramentas da PLATAFORMA —
// nascer empresa, snapshot sob demanda, expurgo de retidos e remoção de empresa.
//
// ⚠ A TELA É A SEGUNDA LINHA. Cada ferramenta confere de novo a plataforma, a confirmação digitada e o estado de agora no
// banco (PLAN-F73 D7–D9); o que a tela faz é dar a mensagem antes da ida e impedir o clique que o banco recusaria.
// ⚠ O código interno da empresa nunca aparece: a pessoa lê o endereço (slug) e o nome. O código só viaja pela prop.

/** O instante de um snapshot como dd/MM/yyyy HH:mm (fuso de São Paulo). */
function dataEHora(iso: string | null): string {
  return formatDateTime(iso).replace(' às ', ' ')
}

/** Pluraliza em pt-BR sem depender de lib: 1 → singular, resto → plural. */
function plural(n: number, singular: string, pluralForma: string): string {
  return `${n} ${n === 1 ? singular : pluralForma}`
}

// ---------------------------------------------------------------------------
// O diálogo de confirmação DIGITADA desta zona (sem justificativa: a trilha das RPCs desta fase leva contagens e ids)
// ---------------------------------------------------------------------------
type RespostaDaConfirmacao = { ok: true; aviso?: string; mensagem?: string } | { ok: false; erro: string }

function DialogoDaRede({
  titulo,
  descricao,
  esperado,
  rotuloBotao,
  mensagemSucesso,
  children,
  onFechar,
  onConfirmar,
}: {
  titulo: string
  descricao: ReactNode
  esperado: string
  rotuloBotao: string
  mensagemSucesso: string
  children?: ReactNode
  onFechar: () => void
  onConfirmar: (confirmacao: string) => Promise<RespostaDaConfirmacao>
}) {
  const router = useRouter()
  const [digitado, setDigitado] = useState('')
  const [executando, start] = useTransition()
  const cancelarRef = useRef<HTMLButtonElement>(null)
  const confere = confereDigitado(digitado, esperado)

  function executar() {
    if (!confere || executando) return
    start(async () => {
      try {
        const res = await onConfirmar(digitado.trim())
        if (!res.ok) {
          toast.error(res.erro, { duration: 12000 })
          return
        }
        // Aviso é sempre GRAVE aqui (arquivo que ficou no armazenamento, conta que não foi bloqueada): alerta longo.
        if (res.aviso) toast.warning(res.aviso, { duration: 15000 })
        else toast.success(res.mensagem ?? mensagemSucesso)
        onFechar()
        router.refresh()
      } catch {
        toast.error(
          'Não foi possível concluir — pelo que sabemos, nada foi alterado. Confira a conexão, recarregue a página e veja o estado atual antes de tentar de novo.',
          { duration: 12000 },
        )
      }
    })
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !executando && onFechar()}>
      <DialogContent
        className="max-h-[90svh] overflow-y-auto sm:max-w-lg"
        onOpenAutoFocus={(e) => {
          // o foco inicial é o CANCELAR: a ação destrutiva nunca fica sob o Enter
          e.preventDefault()
          cancelarRef.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>{descricao}</DialogDescription>
        </DialogHeader>

        {children}

        <ConfirmacaoDigitada
          id="rede-confirmacao"
          rotulo="Para confirmar, digite exatamente:"
          esperado={esperado}
          mono
          valor={digitado}
          confere={confere}
          onChange={setDigitado}
          desabilitado={executando}
        />

        <DialogFooter>
          <Button ref={cancelarRef} type="button" variant="ghost" onClick={onFechar} disabled={executando}>
            Cancelar
          </Button>
          <Button type="button" variant="destructive" onClick={executar} disabled={!confere || executando}>
            {executando ? 'Executando…' : rotuloBotao}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Campo({
  id,
  rotulo,
  dica,
  children,
}: {
  id: string
  rotulo: string
  dica?: string
  children: ReactNode
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{rotulo}</Label>
      {children}
      {dica ? <p className="text-xs text-muted-foreground">{dica}</p> : null}
    </div>
  )
}

/** O nome da empresa de um código — só para o TEXTO da prévia; quem decide é o banco. */
function nomeDe(lista: EmpresaDaPlataforma[], id: string): string {
  for (const e of lista) if (e.id === id) return e.nome
  return ''
}

/** Há empresa sem administrador ativo? Só para o aviso. */
function semAdministrador(lista: EmpresaDaPlataforma[]): boolean {
  for (const e of lista) if (e.adminsAtivos === 0) return true
  return false
}

// ---------------------------------------------------------------------------
// 1. A tabela das rede, com o snapshot sob demanda e a remoção por linha
// ---------------------------------------------------------------------------
function TabelaDeEmpresas({
  rede,
  onRemover,
}: {
  rede: EmpresaDaPlataforma[]
  onRemover: (e: EmpresaDaPlataforma) => void
}) {
  const router = useRouter()
  const [gerando, setGerando] = useState<string | null>(null)
  const [, start] = useTransition()

  function snapshot(e: EmpresaDaPlataforma) {
    setGerando(e.id)
    start(async () => {
      try {
        const res = await pedirSnapshotSobDemanda({ empresaId: e.id })
        if (!res.ok) {
          toast.error(res.erro, { duration: 12000 })
          return
        }
        toast.success(
          `Snapshot de ${e.nome} gerado: ${plural(res.dados.linhas, 'linha', 'linhas')} e ${plural(res.dados.docx, 'documento', 'documentos')}.`,
        )
        router.refresh()
      } catch {
        toast.error('Não foi possível gerar o snapshot agora. Nada foi registrado — tente de novo em instantes.', {
          duration: 12000,
        })
      } finally {
        setGerando(null)
      }
    })
  }

  if (rede.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhuma empresa no sistema.</p>
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Endereço (slug)</TableHead>
          <TableHead>Nome</TableHead>
          <TableHead>Sigla</TableHead>
          <TableHead>Origem</TableHead>
          <TableHead className="text-right">Admins ativos</TableHead>
          <TableHead className="text-right">Membros ativos</TableHead>
          <TableHead>Último snapshot</TableHead>
          <TableHead className="text-right">Ações</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rede.map((e) => (
          <TableRow key={e.id}>
            <TableCell className="font-mono text-xs">{e.slug}</TableCell>
            <TableCell>{e.nome}</TableCell>
            <TableCell className="font-mono text-xs">{e.sigla}</TableCell>
            <TableCell>{e.origem ? 'Sim' : '—'}</TableCell>
            <TableCell className="text-right tabular-nums">
              {e.adminsAtivos === 0 ? (
                <span className="font-medium text-callout-atencao-texto">
                  0 — sem administrador
                </span>
              ) : (
                e.adminsAtivos
              )}
            </TableCell>
            <TableCell className="text-right tabular-nums">{e.membrosAtivos}</TableCell>
            <TableCell className="tabular-nums">
              {e.ultimoSnapshot ? dataEHora(e.ultimoSnapshot) : 'nunca'}
            </TableCell>
            <TableCell className="space-x-2 text-right whitespace-nowrap">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={gerando !== null}
                onClick={() => snapshot(e)}
              >
                {gerando === e.id ? 'Gerando…' : 'Gerar snapshot'}
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={e.origem || gerando !== null}
                title={e.origem ? 'A empresa de origem do sistema não se remove.' : undefined}
                onClick={() => onRemover(e)}
              >
                Remover…
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

// ---------------------------------------------------------------------------
// 2. Nascer uma empresa
// ---------------------------------------------------------------------------
const FORMULARIO_VAZIO = {
  slug: '',
  nome: '',
  sigla: '',
  cor: '',
  digitos: '7',
  dominio: '',
  prefixo: '',
  filialSlug: '',
  filialNome: '',
  filialCidade: '',
  confirmacao: '',
}

function FormularioNascer() {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [f, setF] = useState(FORMULARIO_VAZIO)
  const [criando, start] = useTransition()

  function campo(nome: keyof typeof FORMULARIO_VAZIO) {
    return {
      value: f[nome],
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF((a) => ({ ...a, [nome]: e.target.value })),
      disabled: criando,
    }
  }

  // o banco compara o slug EXATO: a tela confere o que ela mesma normaliza (minúsculas, sem espaço nas pontas)
  const slugNormalizado = f.slug.trim().toLowerCase()
  const confere = slugNormalizado !== '' && confereDigitado(f.confirmacao, slugNormalizado)

  function criar() {
    if (!confere || criando) return
    start(async () => {
      try {
        const res = await nascerEmpresa({
          slug: f.slug,
          nome: f.nome,
          sigla: f.sigla,
          cor: f.cor,
          digitos: Number(f.digitos),
          dominio: f.dominio,
          prefixo: f.prefixo,
          filialSlug: f.filialSlug,
          filialNome: f.filialNome,
          filialCidade: f.filialCidade,
          confirmacao: f.confirmacao.trim(),
        })
        if (!res.ok) {
          toast.error(res.erro, { duration: 12000 })
          return
        }
        toast.success(res.aviso ?? 'Empresa criada.', { duration: 15000 })
        setF(FORMULARIO_VAZIO)
        setAberto(false)
        router.refresh()
      } catch {
        toast.error(
          'Não foi possível concluir. Recarregue a página e confira se a empresa aparece na lista antes de tentar de novo.',
          { duration: 12000 },
        )
      }
    })
  }

  if (!aberto) {
    return (
      <Button type="button" variant="secondary" size="sm" onClick={() => setAberto(true)}>
        Nova empresa…
      </Button>
    )
  }

  return (
    <div className="space-y-4 rounded-md border p-4">
      <p className="text-sm text-muted-foreground">
        Cria a empresa com um domínio de e-mail, uma filial e o vocabulário padrão do produto (motivos, tipos de item e
        termos do import). <strong>Sem administrador</strong>: depois de criada, escolha-a no campo Empresa e convide o
        primeiro administrador em Administração › Usuários.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="nova-slug" rotulo="Endereço (slug)" dica="Letras minúsculas, números e hífen. Ex.: alfa. É o que a empresa usa na porta pública.">
          <Input id="nova-slug" autoComplete="off" spellCheck={false} placeholder="alfa" {...campo('slug')} />
        </Campo>
        <Campo id="nova-nome" rotulo="Nome da empresa">
          <Input id="nova-nome" autoComplete="off" placeholder="Empresa Alfa" {...campo('nome')} />
        </Campo>
        <Campo id="nova-sigla" rotulo="Sigla" dica="2 a 6 letras maiúsculas ou números, começando por letra. Ex.: ALFA.">
          <Input id="nova-sigla" autoComplete="off" spellCheck={false} placeholder="ALFA" {...campo('sigla')} />
        </Campo>
        <Campo id="nova-cor" rotulo="Cor de destaque (opcional)" dica="No formato #rrggbb. Em branco, usa a cor padrão.">
          <Input id="nova-cor" autoComplete="off" spellCheck={false} placeholder="#1d4ed8" {...campo('cor')} />
        </Campo>
        <Campo id="nova-dominio" rotulo="Domínio de e-mail" dica="Quem entra com e-mail deste domínio é aceito. Ex.: alfa.example.">
          <Input id="nova-dominio" autoComplete="off" spellCheck={false} placeholder="alfa.example" {...campo('dominio')} />
        </Campo>
        <Campo id="nova-digitos" rotulo="Dígitos do patrimônio" dica="De 1 a 12. Ex.: 7 para ALFA0001234.">
          <Input id="nova-digitos" type="number" inputMode="numeric" min={1} max={12} {...campo('digitos')} />
        </Campo>
        <Campo
          id="nova-prefixo"
          rotulo="Prefixo do patrimônio (opcional)"
          dica="2 a 4 letras maiúsculas. Em branco, usa a sigla (que então precisa ter só 2 a 4 letras)."
        >
          <Input id="nova-prefixo" autoComplete="off" spellCheck={false} placeholder="ALFA" {...campo('prefixo')} />
        </Campo>
        <div className="hidden sm:block" aria-hidden />
        <Campo id="nova-filial-slug" rotulo="Endereço (slug) da primeira filial">
          <Input id="nova-filial-slug" autoComplete="off" spellCheck={false} placeholder="sede" {...campo('filialSlug')} />
        </Campo>
        <Campo id="nova-filial-nome" rotulo="Nome da primeira filial">
          <Input id="nova-filial-nome" autoComplete="off" placeholder="Sede" {...campo('filialNome')} />
        </Campo>
        <Campo id="nova-filial-cidade" rotulo="Cidade da primeira filial (opcional)">
          <Input id="nova-filial-cidade" autoComplete="off" placeholder="São Paulo" {...campo('filialCidade')} />
        </Campo>
      </div>

      <ConfirmacaoDigitada
        id="nova-confirmacao"
        rotulo="Para criar a empresa, digite o endereço (slug):"
        esperado={slugNormalizado || 'o endereço informado acima'}
        mono
        valor={f.confirmacao}
        confere={confere}
        onChange={(v) => setF((a) => ({ ...a, confirmacao: v }))}
        desabilitado={criando}
      />

      <div className="flex gap-2">
        <Button type="button" onClick={criar} disabled={!confere || criando}>
          {criando ? 'Criando…' : 'Criar empresa'}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setAberto(false)} disabled={criando}>
          Cancelar
        </Button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// 3. O expurgo de retidos: categoria + empresa + (data OU titular) → prévia → confirmação do TOTAL
// ---------------------------------------------------------------------------
type PreviaDoExpurgo = { linhas: number; objetos: number; snapshots: number; total: number }

function PainelExpurgo({ rede }: { rede: EmpresaDaPlataforma[] }) {
  const [categoria, setCategoria] = useState<CategoriaDoExpurgo | ''>('')
  const [empresaId, setEmpresaId] = useState('')
  const [modo, setModo] = useState<'data' | 'titular'>('data')
  const [ate, setAte] = useState('')
  const [titular, setTitular] = useState('')
  const [previa, setPrevia] = useState<PreviaDoExpurgo | null>(null)
  const [calculando, startPrevia] = useTransition()
  const [confirmando, setConfirmando] = useState(false)

  const sistema = categoria !== '' && categoriaDeSistema(categoria)
  const aceitaTitular = categoria !== '' && categoriaAceitaTitular(categoria)
  const modoEfetivo = aceitaTitular ? modo : 'data'

  // trocar qualquer campo invalida a prévia: confirmar com o total de OUTRO recorte é o que a RPC existe para recusar
  function mudar(fn: () => void) {
    fn()
    setPrevia(null)
  }

  const entrada = {
    categoria: categoria === '' ? '' : categoria,
    empresaId: sistema ? null : empresaId === '' ? null : empresaId,
    ate: modoEfetivo === 'data' ? ate : '',
    titular: modoEfetivo === 'titular' ? titular : '',
  }
  const corteInformado = modoEfetivo === 'data' ? ate !== '' : titular.trim() !== ''
  const pronto = categoria !== '' && (sistema || empresaId !== '') && corteInformado

  function calcular() {
    if (!pronto) {
      toast.error('Escolha a categoria, a empresa e o corte (uma data ou o nome do titular).')
      return
    }
    startPrevia(async () => {
      try {
        const res = await previaDoExpurgo(entrada)
        if (!res.ok) {
          toast.error(res.erro, { duration: 12000 })
          return
        }
        setPrevia(res.dados)
      } catch {
        toast.error('Não foi possível calcular a prévia agora. Tente de novo em instantes.')
      }
    })
  }

  const nomeDaEmpresa = nomeDe(rede, empresaId)
  const info = categoria === '' ? null : ROTULO_DA_CATEGORIA[categoria]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-56 space-y-2">
          <Label htmlFor="expurgo-categoria">O que expurgar</Label>
          <Select
            value={categoria}
            onValueChange={(v) => mudar(() => setCategoria(v as CategoriaDoExpurgo))}
          >
            <SelectTrigger id="expurgo-categoria">
              <SelectValue placeholder="Escolha a categoria" />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIAS_DO_EXPURGO.map((c) => (
                <SelectItem key={c} value={c}>
                  {ROTULO_DA_CATEGORIA[c].rotulo}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {!sistema && (
          <div className="min-w-52 space-y-2">
            <Label htmlFor="expurgo-empresa">Empresa</Label>
            <Select value={empresaId} onValueChange={(v) => mudar(() => setEmpresaId(v))}>
              <SelectTrigger id="expurgo-empresa">
                <SelectValue placeholder="Escolha a empresa" />
              </SelectTrigger>
              <SelectContent>
                {rede.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.nome} ({e.slug})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {aceitaTitular && (
          <div className="min-w-44 space-y-2">
            <Label htmlFor="expurgo-modo">Cortar por</Label>
            <Select value={modo} onValueChange={(v) => mudar(() => setModo(v as 'data' | 'titular'))}>
              <SelectTrigger id="expurgo-modo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="data">Data</SelectItem>
                <SelectItem value="titular">Nome do titular</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {modoEfetivo === 'data' ? (
          <div className="space-y-2">
            <Label htmlFor="expurgo-ate">Até (inclusive)</Label>
            <Input
              id="expurgo-ate"
              type="date"
              value={ate}
              onChange={(e) => mudar(() => setAte(e.target.value))}
            />
          </div>
        ) : (
          <div className="min-w-56 space-y-2">
            <Label htmlFor="expurgo-titular">Nome do titular</Label>
            <Input
              id="expurgo-titular"
              autoComplete="off"
              placeholder="ao menos 3 caracteres"
              value={titular}
              onChange={(e) => mudar(() => setTitular(e.target.value))}
            />
          </div>
        )}

        <Button type="button" variant="secondary" onClick={calcular} disabled={calculando}>
          {calculando ? 'Contando…' : 'Ver prévia'}
        </Button>
      </div>

      {info && (
        <p className="text-xs text-muted-foreground">
          {info.efeito} <strong>Não guarda cópia</strong> do que sai — o objetivo é não reter.
        </p>
      )}

      {previa && categoria !== '' && (
        <div className="space-y-3 rounded-md border p-4">
          <p className="text-sm font-medium">
            Seria expurgado agora{sistema ? ', no sistema' : nomeDaEmpresa ? `, em ${nomeDaEmpresa}` : ''}:
          </p>
          <ul className="grid gap-1 text-sm sm:grid-cols-3">
            <li className="flex justify-between gap-4 tabular-nums">
              <span className="text-muted-foreground">Registros</span>
              <strong>{previa.linhas}</strong>
            </li>
            <li className="flex justify-between gap-4 tabular-nums">
              <span className="text-muted-foreground">Arquivos</span>
              <strong>{previa.objetos}</strong>
            </li>
            <li className="flex justify-between gap-4 tabular-nums">
              <span className="text-muted-foreground">Snapshots</span>
              <strong>{previa.snapshots}</strong>
            </li>
          </ul>
          <p className="text-sm tabular-nums">
            Total: <strong>{previa.total}</strong>
          </p>
          <Button
            type="button"
            variant="destructive"
            disabled={previa.total === 0}
            onClick={() => setConfirmando(true)}
          >
            {previa.total === 0 ? 'Não há nada a expurgar' : 'Expurgar…'}
          </Button>
        </div>
      )}

      {confirmando && previa && categoria !== '' && (
        <DialogoDaRede
          titulo={`Expurgar ${ROTULO_DA_CATEGORIA[categoria].rotulo.toLowerCase()}?`}
          descricao={
            <>
              Esta ação <strong>não tem volta</strong> e <strong>não guarda cópia</strong>: o que sai deixa de existir.
            </>
          }
          esperado={fraseDoExpurgo(previa.total)}
          rotuloBotao="Expurgar"
          mensagemSucesso="Expurgo concluído."
          onFechar={() => setConfirmando(false)}
          onConfirmar={async (confirmacao) => {
            const res = await expurgarRetidos({ ...entrada, confirmacao })
            if (!res.ok) return res
            setPrevia(null)
            return {
              ok: true,
              aviso: res.aviso,
              mensagem: `Expurgo concluído: ${plural(res.dados.linhas, 'registro', 'registros')}, ${plural(res.dados.objetosRemovidos, 'arquivo', 'arquivos')} e ${plural(res.dados.snapshotsRemovidos, 'snapshot', 'snapshots')}.`,
            }
          }}
        >
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>
              Saem <strong>{previa.total}</strong> item(ns): {previa.linhas} registro(s), {previa.objetos} arquivo(s) e{' '}
              {previa.snapshots} snapshot(s).
            </li>
            <li>Se o total mudar até o clique, nada é expurgado e a prévia precisa ser refeita.</li>
            <li>A trilha de auditoria guarda a categoria, o corte e as contagens — nunca o conteúdo nem o nome do titular.</li>
          </ul>
        </DialogoDaRede>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// O painel
// ---------------------------------------------------------------------------
export function RedeEmpresasPainel({ rede }: { rede: EmpresaDaPlataforma[] }) {
  const [removendo, setRemovendo] = useState<EmpresaDaPlataforma | null>(null)

  return (
    <div className="space-y-6">
      <section className="space-y-3" aria-labelledby="rede-empresas-titulo">
        <h3 id="rede-empresas-titulo" className="text-sm font-semibold">
          Empresas do sistema
        </h3>
        <TabelaDeEmpresas rede={rede} onRemover={setRemovendo} />
        {semAdministrador(rede) && (
          <p className="rounded border border-callout-atencao-borda bg-callout-atencao p-2 text-sm text-callout-atencao-texto">
            Há empresa <strong>sem administrador ativo</strong>. Escolha-a no campo Empresa e convide o primeiro
            administrador em Administração › Usuários.
          </p>
        )}
        <FormularioNascer />
      </section>

      <section className="space-y-3" aria-labelledby="rede-expurgo-titulo">
        <h3 id="rede-expurgo-titulo" className="text-sm font-semibold">
          Expurgo de dados retidos
        </h3>
        <PainelExpurgo rede={rede} />
      </section>

      {removendo && (
        <DialogoDaRede
          titulo={`Remover a empresa ${removendo.nome}?`}
          descricao={
            <>
              Esta ação <strong>apaga a empresa inteira</strong> — cadastros, ativos, termos e usuários dela.
            </>
          }
          esperado={removendo.slug}
          rotuloBotao="Remover empresa"
          mensagemSucesso="Empresa removida."
          onFechar={() => setRemovendo(null)}
          onConfirmar={async (confirmacao) => {
            const res = await removerEmpresa({ empresaId: removendo.id, confirmacao })
            if (!res.ok) return res
            return {
              ok: true,
              aviso: res.aviso,
              mensagem: `Empresa removida: ${plural(res.dados.linhasApagadas, 'registro apagado', 'registros apagados')}, ${plural(res.dados.contasBloqueadas, 'conta bloqueada', 'contas bloqueadas')}.`,
            }
          }}
        >
          <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>
              Antes de apagar, o sistema gera um <strong>snapshot de segurança</strong> da empresa (com os documentos de
              termo). Ele fica guardado e só sai pelo expurgo.
            </li>
            <li>
              A remoção é <strong>recusada</strong> se alguém da empresa também for de outra empresa: tire o vínculo
              dessa pessoa antes.
            </li>
            <li>
              As contas que ficarem sem vínculo em empresa nenhuma têm o login bloqueado. A empresa de origem do sistema
              não se remove.
            </li>
          </ul>
        </DialogoDaRede>
      )}
    </div>
  )
}
