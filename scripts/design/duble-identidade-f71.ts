// DUBLÊ de `@/lib/empresa/identidade` para a prévia estática da F71 (`previa-f71.tsx`): `escolhidaDoRequest()` devolve uma
// empresa ESCOLHIDA fictícia. A prévia pode trocar a empresa lendo `globalThis.__F71_ESCOLHIDA` (o "depois" da F71 usa isso).
// Mapeado só por `tsconfig.previa-f71.json`; o app nunca o vê.
type EmpresaFicticia = {
  id: string
  slug: string
  nome: string
  papel: 'dev' | 'admin' | 'operador' | 'consulta'
  sigla: string
  corAcento: string | null
  patrimonioDigitos: number
  emiteTermo: boolean
}

const PADRAO: EmpresaFicticia = {
  id: '00000000-0000-4000-8000-00000000a1fa',
  slug: 'alfa',
  nome: 'Empresa Alfa',
  papel: 'admin',
  sigla: 'ALF',
  corAcento: null,
  patrimonioDigitos: 7,
  emiteTermo: true,
}

export const escolhidaDoRequest = async (): Promise<EmpresaFicticia | null> =>
  (globalThis as { __F71_ESCOLHIDA?: EmpresaFicticia }).__F71_ESCOLHIDA ?? PADRAO

export const formatoDaEscolhida = async () => ({ digitos: PADRAO.patrimonioDigitos, sigla: PADRAO.sigla })
export const escolhidaDaSessao = async () => PADRAO
