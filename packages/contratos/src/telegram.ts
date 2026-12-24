import { z } from 'zod';

/** sem_chaves: falta o api_id e o api_hash. desconectado: falta entrar com o código. conectado: há sessão salva. */
export const esquemaEstadoTelegram = z.enum(['sem_chaves', 'desconectado', 'conectado']);
export type EstadoTelegram = z.infer<typeof esquemaEstadoTelegram>;

export const esquemaGrupoTelegram = z.object({
  id: z.string(),
  nome: z.string(),
  escolhido: z.boolean(),
  lidoEm: z.iso.datetime().nullable(),
  mensagensLidas: z.number().int(),
  vagasEncontradas: z.number().int(),
  /** Mensagens nos últimos 30 dias, contadas na última leitura. Null antes da primeira. */
  mensagens30Dias: z.number().int().nullable(),
  ultimaMensagemEm: z.iso.datetime().nullable(),
});
export type GrupoTelegram = z.infer<typeof esquemaGrupoTelegram>;

export const esquemaSituacaoTelegram = z.object({
  estado: esquemaEstadoTelegram,
  grupos: z.array(esquemaGrupoTelegram),
  ultimaLeitura: z.iso.datetime().nullable(),
});
export type SituacaoTelegram = z.infer<typeof esquemaSituacaoTelegram>;

/** "Reler últimos 30 dias": a situação depois da releitura e o que ela achou. */
export const esquemaReleituraTelegram = z.object({
  situacao: esquemaSituacaoTelegram,
  mensagens: z.number().int(),
  vagas: z.number().int(),
  novas: z.number().int(),
});
export type ReleituraTelegram = z.infer<typeof esquemaReleituraTelegram>;

/** Depois de desconectar: o arquivo da sessão sempre é apagado; encerrar no Telegram pode falhar sem internet. */
export const esquemaDesconexaoTelegram = esquemaSituacaoTelegram.extend({ encerradaNoTelegram: z.boolean() });
export type DesconexaoTelegram = z.infer<typeof esquemaDesconexaoTelegram>;

export const esquemaIdDoGrupo = z.string().regex(/^-?\d{1,20}$/, 'Grupo inválido.');

export const esquemaEscolhaDeGrupos = z.object({
  ids: z.array(esquemaIdDoGrupo).max(500),
});
export type EscolhaDeGrupos = z.infer<typeof esquemaEscolhaDeGrupos>;
