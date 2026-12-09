// DUBLÊ de `@/lib/queries/versoes` para a prévia estática da F71 (`previa-f71.tsx`): `versoesVisiveisDesde(empresa)` devolve
// a data que a cena gravou em `globalThis.__F71_DESDE` (indefinido → `null`, a empresa de origem: a lista inteira). Nenhum
// banco, sessão ou `.env`. Mapeado só por `tsconfig.previa-f71.json`; o app nunca o vê.
export const versoesVisiveisDesde = async (empresaId: string): Promise<string | null> => {
  void empresaId // a assinatura é a da leitura real; o dublê não precisa da empresa
  return (globalThis as { __F71_DESDE?: string | null }).__F71_DESDE ?? null
}
