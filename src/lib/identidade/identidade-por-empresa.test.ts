import { describe, expect, it } from 'vitest'

import { SIGLA_PADRAO, identidadeDaEmpresa, identidadeDoSistema } from '@/lib/identidade/sistema'

// A IDENTIDADE POR EMPRESA (F70B · PLAN-F70B decisão 3 e §2.1).
//
// NASCE VERMELHA: `SIGLA_PADRAO` e `identidadeDaEmpresa` ainda não existem em `sistema.ts`.
//
// O que a trava prova:
//   · uma empresa fictícia (`ALFA`) recebe o chip, o título e a descrição DELA, e nenhum resto da WAP;
//   · a WAP (a sigla padrão da instância) recebe os textos de hoje BYTE A BYTE — os literais abaixo são os de hoje,
//     escritos aqui de propósito (se a função derivasse e errasse, a cópia da função não pegaria);
//   · o nome do sistema ("Estoque TI") e o crédito de autoria são do PRODUTO: iguais para qualquer sigla (decisão 3 e 14);
//   · `identidadeDoSistema()` é `identidadeDaEmpresa({ sigla: SIGLA_PADRAO })` — o padrão das telas sem sessão.

// Os valores de HOJE (v1.80.1), fixados à mão.
const DE_HOJE = {
  sigla: 'WAP',
  nome: 'Estoque TI',
  nomeCompleto: 'Estoque TI WAP',
  descricao: 'Controle de ativos de TI da WAP',
  credito: { autor: 'vmatusita', site: 'https://www.vmatusita.com.br' },
} as const

describe('identidadeDaEmpresa — a sigla muda o que a tela mostra', () => {
  it('Alfa: o chip, o título e a descrição são os da Alfa', () => {
    expect(identidadeDaEmpresa({ sigla: 'ALFA' })).toEqual({
      sigla: 'ALFA',
      nome: 'Estoque TI',
      nomeCompleto: 'Estoque TI ALFA',
      descricao: 'Controle de ativos de TI da ALFA',
      credito: DE_HOJE.credito,
    })
  })

  it('Alfa: nenhum campo carrega a sigla da WAP', () => {
    const { sigla, nomeCompleto, descricao } = identidadeDaEmpresa({
      sigla: 'ALFA',
    })
    for (const texto of [sigla, nomeCompleto, descricao]) expect(texto).not.toMatch(/\bWAP\b/)
  })

  it('WAP: os textos de hoje, byte a byte', () => {
    expect(identidadeDaEmpresa({ sigla: 'WAP' })).toStrictEqual(DE_HOJE)
  })

  it('a sigla é só texto: a de 6 caracteres e a com dígito entram como vieram', () => {
    expect(identidadeDaEmpresa({ sigla: 'BETA01' }).nomeCompleto).toBe('Estoque TI BETA01')
    expect(identidadeDaEmpresa({ sigla: 'BETA01' }).descricao).toBe('Controle de ativos de TI da BETA01')
  })
})

describe('o que é do PRODUTO não muda com a empresa (decisões 3 e 14)', () => {
  it.each(['WAP', 'ALFA', 'BETA01', 'XY'])('a sigla %s: nome do sistema e crédito iguais', (sigla) => {
    const id = identidadeDaEmpresa({ sigla })
    expect(id.nome).toBe(DE_HOJE.nome)
    expect(id.credito).toEqual(DE_HOJE.credito)
  })

  it('a forma devolvida é a MESMA de identidadeDoSistema() (as mesmas chaves)', () => {
    expect(Object.keys(identidadeDaEmpresa({ sigla: 'ALFA' })).sort()).toEqual(Object.keys(identidadeDoSistema()).sort())
  })
})

describe('o padrão da instância (as telas sem sessão)', () => {
  it('SIGLA_PADRAO é WAP', () => {
    expect(SIGLA_PADRAO).toBe('WAP')
  })

  it('identidadeDoSistema() = identidadeDaEmpresa({ sigla: SIGLA_PADRAO }) = os valores de hoje', () => {
    expect(identidadeDoSistema()).toStrictEqual(identidadeDaEmpresa({ sigla: SIGLA_PADRAO }))
    expect(identidadeDoSistema()).toStrictEqual(DE_HOJE)
  })
})
