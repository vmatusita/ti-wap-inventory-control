import 'server-only'
import { z } from 'zod'
import { ENUM } from '@/lib/supabase/enums'
import { leituraDeRelacao, leituraDeRpc } from '@/lib/supabase/leitura'

// As formas das leituras de `auth/acesso.ts` (F58 · Frente C · lote 3).

const sn = z.string().nullable()

// F70B (0238) — `contexto_com_marca(p_empresa)`: a EMPRESA DA SESSÃO com a MARCA, a RÉGUA e o TERMO. Sucede a
// `contexto_da_sessao` (F70, 0231 — sai na contração, 0241): as MESMAS cinco colunas (uma linha por empresa que a sessão
// alcança — membership ativa, ou a plataforma em todas —, o cargo nela, a escolhida: `p_empresa` se for alcançável, senão a
// primeira por created_at, id) mais quatro, lidas da MESMA linha de `empresas`, POR EMPRESA ALCANÇÁVEL (a action e o import
// precisam da régua da empresa DELES, não só da escolhida): a sigla, a cor do acento (nula = o padrão do produto), os dígitos
// do patrimônio e se a empresa emite termo (`empresas_com_modelo_de_termo()`, 0192 — a lista mora no SQL).
//
// RPC de LEITURA (`stable`), não recibo: o conferidor de formas PODE chamá-la (nunca escreve), com o nulo e com a legada (a
// matriz `empresa-opcional`). `strictObject`, e cada coluna nova no formato do CHECK dela: a sigla o de `empresas_sigla_formato`
// (0237), a cor o hex de 6 dígitos (o `<style>` da moldura nunca recebe texto livre — e ainda assim só recebe a SAÍDA da
// derivação, `identidade/cor.ts`), a régua o inteiro de 1 a 12. Fora disso é "não deu para saber" (`falha`), nunca o padrão.
export const LEITURA_CONTEXTO_COM_MARCA = leituraDeRpc({
  rotulo: 'auth.contexto-com-marca',
  rpc: 'contexto_com_marca',
  forma: z.strictObject({
    id: z.string(),
    slug: z.string(),
    nome: z.string(),
    papel: ENUM.papelUsuario,
    escolhida: z.boolean(),
    sigla: z.string().regex(/^[A-Z][A-Z0-9]{1,5}$/),
    cor_acento: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .nullable(),
    patrimonio_digitos: z.number().int().min(1).max(12),
    emite_termo: z.boolean(),
  }),
  retorno: 'linhas',
  matriz: { tipo: 'empresa-opcional', empresa: 'p_empresa' },
  ordem: ['id'],
})

// `getOperador` — o que é da CONTA: o nome e o arquivamento. F62: o cargo e o status saíram
// daqui (`profiles.papel`/`profiles.ativo` congelaram — decisão iii) e moram em `membros`.
export const LEITURA_PERFIL_OPERADOR = leituraDeRelacao({
  rotulo: 'auth.perfil-operador',
  origem: 'profiles',
  select: 'nome, excluido_em',
  forma: z.strictObject({
    nome: sn,
    excluido_em: sn,
  }),
  ordem: ['id'],
})

// `getOperador` — o CARGO e o STATUS do operador logado, na membership da empresa legada (F62).
// `membros.papel` é not null (0153) e vem tipado como `PapelUsuario` pelo select, sem cast; o
// `id` é o da membership, que é a dona dos vínculos de escrita (`operador_filiais.membro_id`).
export const LEITURA_MEMBRO_OPERADOR = leituraDeRelacao({
  rotulo: 'auth.membro-operador',
  origem: 'membros',
  select: 'id, papel, ativo',
  forma: z.strictObject({
    id: z.string(),
    papel: ENUM.papelUsuario,
    ativo: z.boolean(),
  }),
  ordem: ['id'],
})
