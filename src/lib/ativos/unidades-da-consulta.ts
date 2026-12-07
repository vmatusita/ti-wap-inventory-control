import {
  efetivar,
  lerEscopo,
  lerUnidades,
  recorteDe,
  type UnidadesEfetivas,
} from '@/lib/auth/recorte-leitura'

// AS UNIDADES QUE A CONSULTA DE LISTA DE FATO PRECISA FILTRAR (F70, 07/12/2026 — PLAN-F70 decisão 10).
//
// A vista da TELA e o filtro da CONSULTA se separam (decisão 6). Sem filtro pedido a vista é `todas` e a consulta recebe a
// igualdade de empresa (`recortarPorUnidade(…, 'empresa_id')`) — é ela que os índices `(empresa_id, <ordem da lista>)` da
// 0232 servem. Mas o operador vinculado a TODAS as unidades da escolhida abre a lista com o filtro de filial preenchido por
// padrão com todas elas (o padrão por cargo, F25): um `in(filial_id, <todas>)` que NÃO restringe nada e que, de quebra,
// tira a igualdade da frente do plano.
//
// Esta função é o "o `in(filial_id)` redundante sai quando as unidades pedidas forem TODAS as da escolhida": quando a lista
// pedida cobre todas as unidades da escolhida, a consulta recebe o `todas` (a igualdade). Com um filtro de verdade (um
// subconjunto), o filtro FICA. Só afeta a consulta: quem desenha a tela continua lendo as unidades originais (os chips, os
// textos e o "Todas" do seletor não mudam).
//
// Vale para a família por id e só quando há escopo (a área logada); a porta pública não passa por aqui.

export function unidadesDaConsulta(unidades: UnidadesEfetivas<'id'>): UnidadesEfetivas<'id'> {
  const vista = lerUnidades(unidades)
  const escopo = lerEscopo(unidades)
  if (escopo === null || vista.modo !== 'lista' || vista.incluiSemUnidade) return unidades
  const pedidas = new Set<number>(vista.valores)
  if (escopo.ids.length === 0 || !escopo.ids.every((id) => pedidas.has(id))) return unidades
  return efetivar(recorteDe({ empresaId: escopo.empresaId, unidades: escopo.slugs }), { familia: 'id', modo: 'todas' })
}
