import { describe, expect, it } from 'vitest'
import { efetivar, lerUnidades, recorteDe } from '@/lib/auth/recorte-leitura'
import { unidadesDaConsulta } from './unidades-da-consulta'

// F70 (07/12/2026) — o `in(filial_id)` redundante sai da consulta (PLAN-F70 decisão 10). Dados fictícios.

const recorte = recorteDe({
  empresaId: 'emp-a',
  unidades: [
    { id: 1, slug: 'sede' },
    { id: 2, slug: 'filial' },
    { id: 3, slug: 'galpao' },
  ],
})

describe('unidadesDaConsulta', () => {
  it('um subconjunto das unidades da escolhida: o filtro FICA (a vista continua a lista)', () => {
    const u = efetivar(recorte, { familia: 'id', modo: 'lista', ids: [2] })
    expect(lerUnidades(unidadesDaConsulta(u))).toEqual({ modo: 'lista', valores: [2], incluiSemUnidade: false })
  })

  it('o pedido que cobre TODAS as unidades (em qualquer ordem): a consulta recebe `todas`', () => {
    const u = efetivar(recorte, { familia: 'id', modo: 'lista', ids: [3, 1, 2] })
    expect(lerUnidades(unidadesDaConsulta(u))).toEqual({ modo: 'todas' })
    // a vista da TELA não muda: quem desenha chips lê a original
    expect(lerUnidades(u).modo).toBe('lista')
  })

  it('já `todas`: devolve o mesmo objeto', () => {
    const u = efetivar(recorte, { familia: 'id', modo: 'todas' })
    expect(unidadesDaConsulta(u)).toBe(u)
  })

  it('unidade de outra empresa na lista não "completa" o conjunto: só as da escolhida contam', () => {
    const u = efetivar(recorte, { familia: 'id', modo: 'lista', ids: [1, 2, 99] })
    // 99 não é da escolhida: sai na interseção, e 1+2 não cobrem a 3 — o filtro fica
    expect(lerUnidades(unidadesDaConsulta(u))).toEqual({ modo: 'lista', valores: [1, 2], incluiSemUnidade: false })
  })
})
