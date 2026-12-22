import { esquemaSituacaoTelegram, type SituacaoTelegram } from '@radar/contratos';
import { chamar } from './cliente';

export const buscarSituacaoTelegram = (): Promise<SituacaoTelegram> => chamar('GET', '/api/telegram', esquemaSituacaoTelegram);

export const atualizarGruposTelegram = (): Promise<SituacaoTelegram> =>
  chamar('POST', '/api/telegram/grupos/atualizar', esquemaSituacaoTelegram);

export const escolherGruposTelegram = (ids: string[]): Promise<SituacaoTelegram> =>
  chamar('PUT', '/api/telegram/grupos', esquemaSituacaoTelegram, { ids });

export const desconectarTelegram = (): Promise<SituacaoTelegram> => chamar('POST', '/api/telegram/desconectar', esquemaSituacaoTelegram);
