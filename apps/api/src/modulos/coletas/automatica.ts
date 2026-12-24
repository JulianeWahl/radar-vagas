import type { Coleta } from '@radar/contratos';
import { registrarErro } from '../../infra/logs';
import type { ServicoColetas } from './servico';

export type ResultadoAutomatico = 'coletou' | 'recente' | 'ocupada' | 'falhou';

/** Um grupo de fontes com o próprio intervalo, como "mensagens" (e-mails, Telegram, Discord) a cada 30 minutos. */
export type GrupoDeColeta = { nome: string; ids: string[]; minutos: number };

export type ColetaAutomatica = {
  /** Coleta cada grupo cuja última coleta, automática ou pelo botão, tem o intervalo do grupo ou mais. */
  verificar(): Promise<{ grupo: string; resultado: ResultadoAutomatico; coletas: Coleta[] }[]>;
};

export function criarColetaAutomatica(
  coletas: Pick<ServicoColetas, 'coletar' | 'ultimas'>,
  grupos: GrupoDeColeta[],
  agora: () => Date = () => new Date(),
): ColetaAutomatica {
  let rodando = false;
  // Também lembra a última tentativa: um leitor desconectado não grava coleta e não deve ser chamado a cada minuto.
  const tentativas = new Map<string, number>();
  return {
    async verificar() {
      const ativos = grupos.filter((g) => g.ids.length > 0);
      if (rodando) return ativos.map((g) => ({ grupo: g.nome, resultado: 'ocupada' as const, coletas: [] }));
      rodando = true;
      try {
        const ultimas = await coletas.ultimas();
        const resultados = [];
        for (const grupo of ativos) {
          const inicios = ultimas.filter((c) => grupo.ids.includes(c.fonte)).map((c) => new Date(c.iniciadaEm).getTime());
          const ultima = Math.max(-Infinity, tentativas.get(grupo.nome) ?? -Infinity, ...inicios);
          if (agora().getTime() - ultima < grupo.minutos * 60 * 1000) {
            resultados.push({ grupo: grupo.nome, resultado: 'recente' as const, coletas: [] });
            continue;
          }
          tentativas.set(grupo.nome, agora().getTime());
          try {
            // Cada fonte já trata a própria falha e fica registrada na tela Sistema.
            resultados.push({ grupo: grupo.nome, resultado: 'coletou' as const, coletas: await coletas.coletar(grupo.ids) });
          } catch (erro) {
            registrarErro(`Coleta automática (${grupo.nome})`, erro);
            resultados.push({ grupo: grupo.nome, resultado: 'falhou' as const, coletas: [] });
          }
        }
        return resultados;
      } catch (erro) {
        registrarErro('Coleta automática', erro);
        return ativos.map((g) => ({ grupo: g.nome, resultado: 'falhou' as const, coletas: [] }));
      } finally {
        rodando = false;
      }
    },
  };
}
