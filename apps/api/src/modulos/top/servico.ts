import type { Top } from '@radar/contratos';
import { diaLocal, NOTA_MINIMA_DO_TOP } from '../../dominio/top';
import { paraResumo } from '../vagas/servico';
import type { RepositorioTop } from './repositorio';

export type ServicoTop = { hoje(): Promise<Top> };

export function criarServicoTop(repositorio: RepositorioTop, agora: () => Date = () => new Date()): ServicoTop {
  return {
    async hoje() {
      const momento = agora();
      const dia = diaLocal(momento);
      const vagas = await repositorio.doDia(dia, momento);
      return { dia, notaMinima: NOTA_MINIMA_DO_TOP, vagas: vagas.map((vaga) => ({ ...paraResumo(vaga), maisNoGrupo: 0 })) };
    },
  };
}
