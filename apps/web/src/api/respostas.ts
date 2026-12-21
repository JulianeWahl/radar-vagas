import {
  esquemaPreparacao,
  esquemaResposta,
  type EdicaoResposta,
  type IdiomaTexto,
  type Preparacao,
  type Resposta,
} from '@radar/contratos';
import { chamar } from './cliente';

export const prepararRespostas = (vagaId: number, idioma: IdiomaTexto | undefined): Promise<Preparacao> =>
  chamar('GET', `/api/vagas/${vagaId}/respostas${idioma ? `?idioma=${idioma}` : ''}`, esquemaPreparacao);

export const salvarResposta = (vagaId: number, edicao: EdicaoResposta): Promise<Resposta> =>
  chamar('PUT', `/api/vagas/${vagaId}/respostas`, esquemaResposta, edicao);
