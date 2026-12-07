import { describe, expect, it } from 'vitest'
import { PARAMETROS_DE_REGISTRO, destinoDaTroca, destinoDoRegistro } from '@/lib/empresa/destino-da-troca'

// F70 (07/12/2026 — PLAN-F70 decisão 7): para onde a pessoa vai depois da troca de empresa. Puro. A rota de um REGISTRO volta
// para a lista da área (o registro é da empresa de antes), os parâmetros que carregam id ou slug saem, e NUNCA há
// redirecionamento aberto: só caminho interno, remontado.

describe('destinoDaTroca — o seletor do topo', () => {
  it.each([
    ['/ativos/00000000-0000-4000-8000-000000000001', '/ativos'],
    ['/ativos/novo', '/ativos/novo'],
    ['/ativos', '/ativos'],
    ['/relatorios/gerados/00000000-0000-4000-8000-000000000002', '/relatorios/gerados'],
    ['/relatorios/gerados', '/relatorios/gerados'],
    ['/relatorios/geral', '/relatorios/geral'],
    ['/relatorios/acesso', '/relatorios/acesso'],
    ['/relatorios/filial-alfa', '/relatorios/geral'],
    ['/admin/usuarios', '/admin/usuarios'],
    ['/', '/'],
  ])('%s -> %s', (rota, esperado) => {
    expect(destinoDaTroca(rota)).toBe(esperado)
  })

  it('tira os parâmetros de registro e mantém os demais', () => {
    expect(destinoDaTroca('/movimentacoes/nova?ativos=a,b&duplicar=x&tipo=saida')).toBe('/movimentacoes/nova?tipo=saida')
    expect(destinoDaTroca('/itens?filial=3&q=teclado')).toBe('/itens?q=teclado')
    expect(destinoDaTroca('/dev?alvo=u&autor=v&aba=auditoria')).toBe('/dev?aba=auditoria')
  })

  it('a lista de parâmetros de registro é FECHADA (muda só com o teste)', () => {
    expect([...PARAMETROS_DE_REGISTRO]).toEqual(['filial', 'ativo', 'ativos', 'duplicar', 'item', 'alvo', 'autor'])
  })

  it.each([
    ['//outro.exemplo/x'],
    ['https://outro.exemplo/'],
    ['/\\outro.exemplo'],
    ['/%2F%2Foutro.exemplo'],
    ['/%5Coutro.exemplo'],
    ['/\t/outro.exemplo'],
    ['javascript:alert(1)'],
    [''],
    [null],
    [undefined],
    [42],
    ['/' + 'a'.repeat(3000)],
  ])('recusa %j (sem redirecionamento aberto) e cai na raiz', (rota) => {
    expect(destinoDaTroca(rota)).toBe('/')
    expect(destinoDoRegistro(rota)).toBe('/')
  })
})

describe('destinoDoRegistro — o botão do aviso "Abrir na <empresa>"', () => {
  it('é a PRÓPRIA rota, validada e remontada (com os parâmetros)', () => {
    expect(destinoDoRegistro('/ativos/00000000-0000-4000-8000-000000000001')).toBe('/ativos/00000000-0000-4000-8000-000000000001')
    expect(destinoDoRegistro('/movimentacoes/nova?ativos=a,b&duplicar=x')).toBe('/movimentacoes/nova?ativos=a%2Cb&duplicar=x')
  })

  it('o destino sai SEMPRE de pathname + search, nunca da string crua', () => {
    const d = destinoDoRegistro('/ativos?filial=3#fragmento')
    expect(d).toBe('/ativos?filial=3')
    expect(d.startsWith('/')).toBe(true)
    expect(d.startsWith('//')).toBe(false)
  })
})
