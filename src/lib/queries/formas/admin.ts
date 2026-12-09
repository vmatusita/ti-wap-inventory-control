import 'server-only'
import { z } from 'zod'
import { ENUM } from '@/lib/supabase/enums'
import { leituraDeRelacao, leituraDeRpc } from '@/lib/supabase/leitura'

// As formas das leituras de `queries/admin.ts` (F58 · Frente C · lote 2; F69: as leituras de conta por empresa).

export const LEITURA_MOTIVOS_ADMIN = leituraDeRelacao({
  rotulo: 'admin.motivos',
  origem: 'motivos',
  select: 'codigo, rotulo, aplica_a, ativo',
  forma: z.strictObject({
    codigo: z.string(),
    rotulo: z.string(),
    aplica_a: z.array(ENUM.tipoMovimentacao),
    ativo: z.boolean(),
  }),
  ordem: ['codigo'],
})

// F69 (0219) — as senhas DA EMPRESA pela função do banco (`senhas_acesso_da_empresa`), com a sessão de quem pede. NUNCA o
// `hash` (OS-F3 3.10): a função não o devolve; devolve o FORMATO derivado dele por dentro — 'atual' (bcrypt, o que a
// porta confere) ou 'antigo' (as scrypt de antes da F68, que não abrem mais). Até a F69 esta leitura era a relação
// `senhas_acesso` pelo client ADMINISTRATIVO, sem empresa.
export const LEITURA_SENHAS_ACESSO = leituraDeRpc({
  rotulo: 'admin.senhas-acesso',
  rpc: 'senhas_acesso_da_empresa',
  forma: z.strictObject({
    id: z.string(),
    rotulo: z.string(),
    ativa: z.boolean(),
    created_at: z.string(),
    ultimo_uso: z.string().nullable(),
    // o tipo gerado é `string`; a função só devolve 'atual' ou 'antigo' (a tela lê qualquer outro como antigo)
    formato: z.string(),
  }),
  retorno: 'linhas',
  matriz: { tipo: 'empresa-legada', empresa: 'p_empresa' },
  ordem: ['id'],
})

// F69 (0219) — e-mail, último acesso e bloqueio de login SÓ dos membros da empresa (`contas_da_empresa`), no lugar da
// enumeração do projeto Auth (`auth.admin`, até 10 mil contas). O e-mail sai NULL para o membro sem conta no Auth.
export const LEITURA_CONTAS_DA_EMPRESA = leituraDeRpc({
  rotulo: 'admin.contas-da-empresa',
  rpc: 'contas_da_empresa',
  forma: z.strictObject({
    id: z.string(),
    email: z.string().nullable(),
    ultimo_acesso: z.string().nullable(),
    banido: z.boolean(),
    // a conta tem vínculo ATIVO em outra empresa (só o booleano — nunca qual)
    ativo_em_outra_empresa: z.boolean(),
  }),
  retorno: 'linhas',
  matriz: { tipo: 'empresa-legada', empresa: 'p_empresa' },
  ordem: ['id'],
})

// F69 (0219) — a linha ÚNICA da busca por e-mail (`conta_por_email`). Não é leitura de tela (o conferidor não a chama: ela
// pede um e-mail), é a resposta que o convite e o link de acesso decidem (`src/lib/auth/convite.ts`).
export const FORMA_CONTA_POR_EMAIL = z.strictObject({
  existe: z.boolean(),
  conta_id: z.string().nullable(),
  membro_aqui: z.boolean(),
  papel_aqui: ENUM.papelUsuario.nullable(),
  ativo_aqui: z.boolean().nullable(),
  perfil_arquivado: z.boolean(),
  tem_outra_empresa: z.boolean(),
  alvo_plataforma: z.boolean(),
  nunca_entrou: z.boolean().nullable(),
  dominio_aceito_aqui: z.boolean(),
  sou_dev_aqui: z.boolean(),
  sou_plataforma: z.boolean(),
})

// F70C (0244) — os domínios de e-mail aceitos pela empresa (`dominios_da_empresa`), com a sessão de quem pede: o
// administrador DA EMPRESA (ou a plataforma); os outros recebem 42501. A ORDEM é a do banco — a ordem em que a plataforma
// os acrescentou (o texto da tela sai dela: "@wap.ind.br, @stefanini.com ou @latam.stefanini.com"); o call-site NÃO
// reordena. A `ordem` abaixo é só a chave total do conferidor (o domínio é único na empresa).
export const LEITURA_DOMINIOS_DA_EMPRESA = leituraDeRpc({
  rotulo: 'admin.dominios-da-empresa',
  rpc: 'dominios_da_empresa',
  forma: z.strictObject({ dominio: z.string() }),
  retorno: 'linhas',
  matriz: { tipo: 'empresa-legada', empresa: 'p_empresa' },
  ordem: ['dominio'],
})

// F70C (0247) — os ids das contas do SUPORTE DO SISTEMA (`ids_do_suporte_do_sistema`), para o rótulo do "Quem fez". Quem
// é membro ativo de alguma empresa (ou a plataforma) recebe o conjunto; o resto recebe VAZIO, sem erro. Só ids.
export const LEITURA_IDS_DO_SUPORTE_DO_SISTEMA = leituraDeRpc({
  rotulo: 'admin.ids-do-suporte-do-sistema',
  rpc: 'ids_do_suporte_do_sistema',
  forma: z.strictObject({ id: z.string() }),
  retorno: 'linhas',
  matriz: { tipo: 'sem-argumentos' },
  ordem: ['id'],
})

// F70C (0246) — a RELEITURA do login desejado (`login_bloqueado_desejado`, um booleano ou NULL), que a reconciliação com o
// Auth faz depois de cada escrita. Não é leitura de tela (o conferidor não a chama: ela pede um alvo), é a resposta que
// `reconciliarLogin` (`src/lib/auth/login-desejado.ts`) compara com o que escreveu.
export const FORMA_LOGIN_BLOQUEADO_DESEJADO = z.boolean().nullable()
