import { esquemaEmpresas, type Empresa } from '@radar/contratos';
import { chamar } from './cliente';

export const listarEmpresas = (): Promise<Empresa[]> => chamar('GET', '/api/empresas', esquemaEmpresas);
