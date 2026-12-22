import { esquemaDesfeito, esquemaRespostaSalva, esquemaRespostasSalvas, type RespostaSalva } from '@radar/contratos';
import { chamar } from './cliente';

export const listarRespostasSalvas = (): Promise<{ respostas: RespostaSalva[] }> =>
  chamar('GET', '/api/respostas-salvas', esquemaRespostasSalvas);

export const editarRespostaSalva = ({ id, texto }: { id: number; texto: string }): Promise<RespostaSalva> =>
  chamar('PATCH', `/api/respostas-salvas/${id}`, esquemaRespostaSalva, { texto });

export const apagarRespostaSalva = async (id: number): Promise<void> => {
  await chamar('DELETE', `/api/respostas-salvas/${id}`, esquemaDesfeito);
};
