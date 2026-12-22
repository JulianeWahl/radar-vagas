import { z } from 'zod';

export const esquemaSituacaoGmail = z.object({
  /** dados/gmail-credencial.json existe e é de um app para computador. */
  credencial: z.boolean(),
  /** GMAIL_CONTA está no .env. */
  contaConfigurada: z.boolean(),
  conectado: z.boolean(),
  conta: z.string().nullable(),
});
export type SituacaoGmail = z.infer<typeof esquemaSituacaoGmail>;

export const esquemaDesconexaoGmail = z.object({
  /** Falso quando o Google não confirmou: o token local foi apagado mesmo assim. */
  revogado: z.boolean(),
});
export type DesconexaoGmail = z.infer<typeof esquemaDesconexaoGmail>;

/** O que a API põe em ?gmail= ao voltar do Google para a tela Sistema. */
export const RESULTADOS_DA_CONEXAO = [
  'conectado',
  'negado',
  'pedido_invalido',
  'conta_errada',
  'escopo_errado',
  'sem_credencial',
  'credencial_invalida',
  'sem_conta',
  'falha',
] as const;
export type ResultadoDaConexao = (typeof RESULTADOS_DA_CONEXAO)[number];

export const esquemaResumoAlertas = z.object({
  ultimaLeitura: z.iso.datetime().nullable(),
  lidos: z.number().int(),
  /** Alertas de formato desconhecido: nada foi inventado, e a pessoa confere no Gmail. */
  naoReconhecidos: z.array(
    z.object({ fonte: z.string().nullable(), remetente: z.string(), assunto: z.string(), recebidoEm: z.iso.datetime() }),
  ),
});
export type ResumoAlertas = z.infer<typeof esquemaResumoAlertas>;

/** O id da leitura de e-mails na lista de coletas. */
export const FONTE_EMAIL = 'email';
