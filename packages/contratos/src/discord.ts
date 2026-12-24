import { z } from 'zod';

/** A leitura do canal do Discord, como uma fonte só, na lista de coletas. */
export const FONTE_DISCORD = 'discord';

const PREFIXO_DISCORD = 'Discord · ';

/** O canal é a fonte das vagas, com o nome que aparece na tela: "Discord · vagas-junior". */
export const fonteDoCanal = (nome: string): string => `${PREFIXO_DISCORD}${nome}`.slice(0, 200);

/**
 * desligado: DISCORD_LIGADO não é "sim" (o padrão); o radar não lê o Discord e a tela não mostra o cartão.
 * sem_configuracao: ligado, mas falta DISCORD_TOKEN ou DISCORD_CANAL no .env. configurado: o radar tenta ler na coleta.
 */
export const esquemaEstadoDiscord = z.enum(['desligado', 'sem_configuracao', 'configurado']);
export type EstadoDiscord = z.infer<typeof esquemaEstadoDiscord>;

export const esquemaSituacaoDiscord = z.object({
  estado: esquemaEstadoDiscord,
  /** O id do canal no .env, ou null. Nunca o token. */
  canalId: z.string().nullable(),
  /** O nome do canal, conhecido depois da primeira leitura. */
  canal: z.string().nullable(),
  lidoEm: z.iso.datetime().nullable(),
  mensagensLidas: z.number().int(),
  vagasEncontradas: z.number().int(),
  /** Mensagens nos últimos 30 dias, contadas na última leitura. Null antes da primeira. */
  mensagens30Dias: z.number().int().nullable(),
  ultimaMensagemEm: z.iso.datetime().nullable(),
});
export type SituacaoDiscord = z.infer<typeof esquemaSituacaoDiscord>;

/** "Reler últimos 30 dias": a situação depois da releitura e o que ela achou. */
export const esquemaReleituraDiscord = z.object({
  situacao: esquemaSituacaoDiscord,
  mensagens: z.number().int(),
  vagas: z.number().int(),
  novas: z.number().int(),
  /** Um problema que não impediu a leitura, como mensagens sem conteúdo por falta do Message Content Intent. */
  aviso: z.string().nullable(),
});
export type ReleituraDiscord = z.infer<typeof esquemaReleituraDiscord>;
