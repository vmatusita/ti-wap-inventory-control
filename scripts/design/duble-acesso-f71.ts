// DUBLÊ de `@/lib/auth/acesso` para a prévia estática da F71 (`previa-f71.tsx`): as duas páginas fotografadas
// (/versoes e /ajuda/[slug]) só perguntam "há operador?". Aqui há — um administrador 100% FICTÍCIO. Nenhum banco, sessão ou `.env`.
// Mapeado só por `tsconfig.previa-f71.json`; o app nunca o vê. O "depois" troca o cargo por `globalThis.__F71_PAPEL`
// ('dev' = o suporte do sistema, a plataforma).
type Papel = 'dev' | 'admin' | 'operador' | 'consulta'
export const getOperador = async () => ({
  id: '20000000-0000-4000-8000-000000000001',
  nome: 'Fulano de Tal',
  papel: ((globalThis as { __F71_PAPEL?: Papel }).__F71_PAPEL ?? 'admin') as Papel,
  escopoEscrita: [1, 2] as readonly number[],
  email: 'fulano@exemplo.test',
  empresaId: '00000000-0000-4000-8000-00000000a1fa',
})
