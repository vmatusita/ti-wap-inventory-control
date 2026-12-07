'use client'

import { PainelErro } from '@/components/layout/painel-erro'
import { Pagina } from '@/components/layout/pagina'

// A FALHA AO CONFERIR A EMPRESA DA SESSÃO (F70, 07/12/2026 — PLAN-F70 decisão 5).
//
// O layout do app pergunta ao banco qual é a empresa da sessão; se a RPC falha (rede, timeout), a pessoa NÃO é deslogada
// (a lição da F21: relogar não conserta uma falha de rede). Este painel diz o que houve e oferece "Tentar de novo" — o
// MESMO botão dos boundaries de erro (`PainelErro` + `TentarNovamente`: refaz as leituras do servidor). O layout é Server
// Component e não pode passar função por prop, por isso este wrapper de cliente existe.
export function FalhaAoConferir({ mensagem }: { mensagem: string }) {
  return (
    // sem a barra e o cabeçalho (a sessão não foi conferida): o casco estreito é a coluna, e o `main` só dá a margem
    <main className="p-6">
      <Pagina largura="estreita">
      <PainelErro titulo="Não foi possível abrir o sistema agora" mensagem={mensagem} reset={() => {}} rotuloTentar="Tentar de novo" />
      </Pagina>
    </main>
  )
}
