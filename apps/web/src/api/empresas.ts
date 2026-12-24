import {
  esquemaListaEmpresas,
  esquemaResultadoAcompanhar,
  esquemaResultadoAvisar,
  type EmpresaNaLista,
  type ResultadoAcompanhar,
  type ResultadoAvisar,
} from '@radar/contratos';
import { chamar } from './cliente';

export const listarEmpresas = (): Promise<EmpresaNaLista[]> => chamar('GET', '/api/empresas', esquemaListaEmpresas);

export const acompanharEmpresa = (vagaId: number): Promise<ResultadoAcompanhar> =>
  chamar('POST', '/api/empresas/acompanhar', esquemaResultadoAcompanhar, { vagaId });

export const avisarEmpresa = (empresa: string, ligado: boolean): Promise<ResultadoAvisar> =>
  chamar('PUT', '/api/empresas/avisar', esquemaResultadoAvisar, { empresa, ligado });
