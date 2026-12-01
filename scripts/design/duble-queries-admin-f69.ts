// DUBLÊ de `@/lib/queries/admin` para a prévia estática da F69 (`previa-f69.tsx`): a página REAL de Administração ›
// Senhas de acesso, com a leitura trocada por linhas 100% FICTÍCIAS — nenhum banco, nenhuma sessão, nenhum `.env`.
// Mapeado só por `tsconfig.previa-f69.json`; o app nunca o vê.

export type SenhaFicticia = {
  id: string
  rotulo: string
  ativa: boolean
  created_at: string
  ultimo_uso: string | null
  formato: 'atual' | 'antigo'
}

const SENHAS: SenhaFicticia[] = [
  { id: '00000000-f690-4000-8000-00000000e001', rotulo: 'Filial Fictícia Norte', ativa: true, created_at: '2026-11-20T13:00:00Z', ultimo_uso: '2026-11-30T15:20:00Z', formato: 'atual' },
  { id: '00000000-f690-4000-8000-00000000e002', rotulo: 'Parceiro Fictício Sul', ativa: true, created_at: '2026-08-02T12:00:00Z', ultimo_uso: '2026-11-01T10:05:00Z', formato: 'antigo' },
  { id: '00000000-f690-4000-8000-00000000e003', rotulo: 'Gestor Fictício (teste)', ativa: false, created_at: '2026-11-19T18:00:00Z', ultimo_uso: null, formato: 'atual' },
]

// a página de ANTES (main) chama sem argumento; a de DEPOIS, com a empresa — o dublê aceita os dois
export async function listarSenhasAcesso(...empresa: [string?]): Promise<SenhaFicticia[]> {
  void empresa
  return SENHAS
}
