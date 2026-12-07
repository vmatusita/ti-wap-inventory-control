'use client'

import { useState, useTransition } from 'react'
import { Building2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Aviso } from '@/components/layout/aviso'
import { escolherEmpresa } from '@/lib/actions/empresa'

// O REGISTRO DE OUTRA EMPRESA (F70, 07/12/2026 — PLAN-F70 decisão 8 e §3, caso (a)).
//
// A rota abriu um registro (um ativo, uma movimentação, um relatório gerado) que NÃO é da empresa escolhida, mas é de
// outra que a sessão alcança. Este aviso diz de qual empresa ele é e oferece "Abrir na <empresa>": a troca
// (`escolherEmpresa`, modo `abrir-registro`) e a volta à MESMA URL, já com a empresa do registro.
//
// ⚠ RECEBE SÓ O QUE O CONTEXTO DA SESSÃO JÁ TEM: o id e o nome das empresas (do contexto, nunca da linha) e a rota.
// Nenhum campo do registro chega aqui — nem patrimônio, nem nome, nem data. O teste de componente varre o HTML.
//
// Slug repetido em várias empresas alcançáveis (a lista na URL): um botão por empresa, na ordem do contexto.

export type EmpresaDoAviso = { readonly id: string; readonly nome: string }

export function RegistroDeOutraEmpresa({
  empresas,
  rota,
}: {
  empresas: readonly EmpresaDoAviso[]
  rota: string
}) {
  const [pendente, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)

  if (empresas.length === 0) return null

  function abrir(empresaId: string) {
    setErro(null)
    iniciar(async () => {
      // sucesso = redirect (a action não volta); só a recusa chega aqui
      const r = await escolherEmpresa({ empresaId, rota, modo: 'abrir-registro' })
      if (!r.ok) setErro(r.erro ?? 'Não foi possível trocar de empresa agora.')
    })
  }

  const titulo =
    empresas.length === 1 ? `Este registro é da ${empresas[0].nome}.` : 'Este registro é de outra empresa.'

  return (
    <div className="flex flex-col gap-3">
      <Aviso intencao="atencao" icone={<Building2 className="size-4" aria-hidden />}>
        <p className="font-medium">{titulo}</p>
        <p className="text-muted-foreground">
          Você está vendo outra empresa. Para abrir o registro, troque para a empresa dele.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {empresas.map((e) => (
            <Button key={e.id} type="button" size="sm" disabled={pendente} onClick={() => abrir(e.id)}>
              Abrir na {e.nome}
            </Button>
          ))}
        </div>
      </Aviso>
      {erro ? <Aviso intencao="erro">{erro}</Aviso> : null}
    </div>
  )
}
