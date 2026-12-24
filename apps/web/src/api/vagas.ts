import {
  esquemaColetas,
  esquemaListaVagas,
  esquemaTop,
  esquemaVaga,
  type Coletas,
  type EdicaoVaga,
  type ListaVagas,
  type NovaVaga,
  type Top,
  type Vaga,
} from '@radar/contratos';
import { chamar } from './cliente';

export const listarVagas = (filtros: string): Promise<ListaVagas> =>
  chamar('GET', `/api/vagas?${filtros}`, esquemaListaVagas);

export const buscarVaga = (id: string): Promise<Vaga> =>
  chamar('GET', `/api/vagas/${encodeURIComponent(id)}`, esquemaVaga);

export const adicionarVaga = (nova: NovaVaga): Promise<Vaga> => chamar('POST', '/api/vagas', esquemaVaga, nova);

export const editarVaga = (id: number, edicao: EdicaoVaga): Promise<Vaga> =>
  chamar('PATCH', `/api/vagas/${id}`, esquemaVaga, edicao);

export const colarLink = (id: number, url: string): Promise<Vaga> =>
  chamar('PUT', `/api/vagas/${id}/link`, esquemaVaga, { url });

export const pularVaga = (id: number, motivo: string): Promise<Vaga> =>
  chamar('POST', `/api/vagas/${id}/pular`, esquemaVaga, { motivo });

export const desfazerPulo = (id: number): Promise<Vaga> =>
  chamar('POST', `/api/vagas/${id}/desfazer-pulo`, esquemaVaga);

export const ultimasColetas = (): Promise<Coletas> => chamar('GET', '/api/coletas/ultimas', esquemaColetas);

export const coletar = (): Promise<Coletas> => chamar('POST', '/api/coletas', esquemaColetas);

export const buscarTop = (): Promise<Top> => chamar('GET', '/api/top', esquemaTop);

export const encerrarVaga = (id: number): Promise<Vaga> => chamar('POST', `/api/vagas/${id}/encerrar`, esquemaVaga);

export const desfazerEncerramento = (id: number): Promise<Vaga> =>
  chamar('POST', `/api/vagas/${id}/desfazer-encerramento`, esquemaVaga);
