import { esquemaListaEmpresas, esquemaResultadoAcompanhar, type EmpresaNaLista, type ResultadoAcompanhar } from '@radar/contratos';
import { chamar } from './cliente';

export const listarEmpresas = (): Promise<EmpresaNaLista[]> => chamar('GET', '/api/empresas', esquemaListaEmpresas);

export const acompanharEmpresa = (vagaId: number): Promise<ResultadoAcompanhar> =>
  chamar('POST', '/api/empresas/acompanhar', esquemaResultadoAcompanhar, { vagaId });
