import { esquemaReleituraDiscord, esquemaSituacaoDiscord, type ReleituraDiscord, type SituacaoDiscord } from '@radar/contratos';
import { chamar } from './cliente';

export const buscarSituacaoDiscord = (): Promise<SituacaoDiscord> => chamar('GET', '/api/discord', esquemaSituacaoDiscord);

export const relerDiscord = (): Promise<ReleituraDiscord> => chamar('POST', '/api/discord/reler', esquemaReleituraDiscord);
