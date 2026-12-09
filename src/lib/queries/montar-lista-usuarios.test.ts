import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { montarListaUsuarios } from '@/lib/queries/montar-lista-usuarios'

// F70C (09/12/2026) — QUEM FOI TIRADO DA EMPRESA SAI DA LISTA (decisão 09/12-1 do Johnny; PLAN-F70C §3.1). A linha de
// `membros` FICA (encerrada e inativa — o nome continua no "Quem fez"), mas a lista de Administração › Usuários não a
// mostra: nem a montagem (aqui), nem a leitura de `membros` pela sessão (`listarUsuarios`, que filtra no banco), nem
// `contas_da_empresa` (recriada na 0245). Dados 100% fictícios.

const P = (n: number) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`

describe('montarListaUsuarios — o encerrado não aparece', () => {
  it('ativo e desativado aparecem; o encerrado (tirado da empresa) não', () => {
    const r = montarListaUsuarios({
      membros: [
        { profile_id: P(1), papel: 'admin', ativo: true, encerrado_em: null },
        { profile_id: P(2), papel: 'consulta', ativo: false, encerrado_em: null },
        { profile_id: P(3), papel: 'operador', ativo: false, encerrado_em: '2026-12-09T12:00:00.000Z' },
      ],
      perfis: [
        { id: P(1), nome: 'Fulano de Tal', created_at: '2026-03-10T12:00:00.000Z' },
        { id: P(2), nome: 'Beltrana Souza', created_at: '2026-04-02T12:00:00.000Z' },
        { id: P(3), nome: 'Cicrano Lima', created_at: '2026-05-20T12:00:00.000Z' },
      ],
      vinculos: [],
      contas: [],
    })
    expect(r.usuarios.map((u) => u.nome)).toEqual(['Beltrana Souza', 'Fulano de Tal'])
  })
})

describe('listarUsuarios — a leitura de membros já corta o encerrado no banco', () => {
  it('o select de membros pede encerrado_em e filtra .is("encerrado_em", null)', () => {
    const fonte = readFileSync(fileURLToPath(new URL('./admin.ts', import.meta.url)), 'utf8').replace(/\s+/g, '')
    const i = fonte.indexOf('exportasyncfunctionlistarUsuarios(')
    const c = fonte.slice(i, fonte.indexOf('exportasyncfunction', i + 10))
    expect(c).toMatch(/\.from\('membros'\)\.select\('profile_id,papel,ativo,encerrado_em'\)\.eq\('empresa_id',empresaId\)\.is\('encerrado_em',null\)/)
  })
})
