import {
  esquemaAnalise,
  esquemaTextoLido,
  esquemaVagaSalvaPelaAnalise,
  type Analise,
  type TextoLido,
  type VagaParaSalvar,
  type VagaSalvaPelaAnalise,
} from '@radar/contratos';
import { chamar } from './cliente';

export const analisarTexto = (texto: string): Promise<Analise> => chamar('POST', '/api/analisar', esquemaAnalise, { texto });

/** A imagem vai como arquivo e só passa pela memória da API: não é guardada. */
export const lerImagem = (imagem: Blob): Promise<TextoLido> => chamar('POST', '/api/analisar/imagem', esquemaTextoLido, imagem);

export const salvarAnalisada = (vaga: VagaParaSalvar): Promise<VagaSalvaPelaAnalise> =>
  chamar('POST', '/api/analisar/salvar', esquemaVagaSalvaPelaAnalise, vaga);
