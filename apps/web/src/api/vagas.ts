import { esquemaVaga, type NovaVaga, type Vaga } from '@radar/contratos';
import { enviar } from './cliente';

export function adicionarVaga(nova: NovaVaga): Promise<Vaga> {
  return enviar('/api/vagas', nova, esquemaVaga);
}
