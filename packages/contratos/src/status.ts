// Fica fora de candidaturas.ts para a vaga também poder mostrar o status da candidatura dela.
import { z } from 'zod';

export const esquemaStatus = z.enum(['autorizada', 'enviada', 'respondeu', 'teste', 'entrevista', 'oferta', 'recusada', 'encerrada']);
export type Status = z.infer<typeof esquemaStatus>;

/** Candidaturas que terminaram sem seguir adiante: ficam fora do topo e da seção das ativas. */
export const STATUS_FINALIZADOS: readonly Status[] = ['recusada', 'encerrada'];

/** Ao marcar a vaga como encerrada, só estas candidaturas mudam sozinhas: ainda não houve resposta da empresa. */
export const STATUS_QUE_A_VAGA_ENCERRADA_FECHA: readonly Status[] = ['autorizada', 'enviada'];

/** Nestes status, sete dias sem novidade pedem uma cobrança. */
export const STATUS_QUE_ESPERAM_RETORNO: readonly Status[] = ['enviada', 'respondeu', 'teste', 'entrevista'];
export const DIAS_PARA_COBRAR = 7;
