import { registrarErro } from '../../infra/logs';
import type { ServicoColetas } from './servico';

export const HORAS_ENTRE_COLETAS = 6;

export type ResultadoAutomatico = 'coletou' | 'recente' | 'ocupada' | 'falhou';

export type ColetaAutomatica = {
  /** Coleta tudo (GitHub e e-mails) se a última coleta, automática ou pelo botão, tem 6 horas ou mais. */
  verificar(): Promise<ResultadoAutomatico>;
};

export function criarColetaAutomatica(
  coletas: Pick<ServicoColetas, 'coletar' | 'ultimas'>,
  agora: () => Date = () => new Date(),
): ColetaAutomatica {
  let rodando = false;
  return {
    async verificar() {
      if (rodando) return 'ocupada';
      rodando = true;
      try {
        const inicios = (await coletas.ultimas()).map((c) => new Date(c.iniciadaEm).getTime());
        const ultima = inicios.length > 0 ? Math.max(...inicios) : null;
        if (ultima !== null && agora().getTime() - ultima < HORAS_ENTRE_COLETAS * 60 * 60 * 1000) return 'recente';
        // Cada fonte já trata a própria falha e fica registrada na tela Sistema.
        await coletas.coletar();
        return 'coletou';
      } catch (erro) {
        registrarErro('Coleta automática', erro);
        return 'falhou';
      } finally {
        rodando = false;
      }
    },
  };
}
