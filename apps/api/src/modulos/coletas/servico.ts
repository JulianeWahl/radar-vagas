import type { Coleta as ColetaContrato } from '@radar/contratos';
import type { FonteDeVagas } from '../../fontes/fonte';
import { ErroApi } from '../../infra/erros';
import { ErroFonte } from '../../infra/http';
import { registrarErro } from '../../infra/logs';
import type { AvaliarVagas } from '../avaliacao/servico';
import type { RepositorioVagas } from '../vagas/repositorio';
import type { NovaColeta, RepositorioColetas } from './repositorio';

export type ServicoColetas = {
  coletar(ids?: string[]): Promise<ColetaContrato[]>;
  ultimas(): Promise<ColetaContrato[]>;
};

export function criarServicoColetas(
  fontes: FonteDeVagas[],
  vagas: Pick<RepositorioVagas, 'gravarColetadas'>,
  coletas: RepositorioColetas,
  avaliar: AvaliarVagas,
): ServicoColetas {
  // Trata o próprio erro: uma fonte fora do ar não derruba as outras.
  async function coletarFonte(fonte: FonteDeVagas): Promise<NovaColeta> {
    const inicio = { fonte: fonte.id, iniciadaEm: new Date(), novas: 0, atualizadas: 0, semMudanca: 0 };
    try {
      const resumo = await vagas.gravarColetadas(fonte.id, await fonte.buscar());
      return { ...inicio, ...resumo, resultado: 'sucesso', erro: null, terminadaEm: new Date() };
    } catch (erro) {
      registrarErro(`Coleta de ${fonte.id}`, erro);
      const mensagem = erro instanceof ErroFonte ? erro.message : 'Erro inesperado. Veja o terminal da API.';
      return { ...inicio, resultado: 'falha', erro: mensagem, terminadaEm: new Date() };
    }
  }

  return {
    async coletar(ids) {
      const desconhecida = ids?.find((id) => !fontes.some((f) => f.id === id));
      if (desconhecida !== undefined) {
        const conhecidas = fontes.map((f) => f.id).join(', ');
        throw new ErroApi(400, 'FONTE_DESCONHECIDA', `Não conheço a fonte "${desconhecida}". Use: ${conhecidas}.`);
      }
      const escolhidas = ids ? fontes.filter((f) => ids.includes(f.id)) : fontes;
      const resultados = await Promise.all(escolhidas.map(coletarFonte));
      await coletas.registrar(resultados);
      await avaliar();
      return resultados.map(paraContrato);
    },
    ultimas: async () => (await coletas.ultimas()).map(paraContrato),
  };
}

function paraContrato(coleta: NovaColeta): ColetaContrato {
  return {
    fonte: coleta.fonte,
    iniciadaEm: coleta.iniciadaEm.toISOString(),
    terminadaEm: coleta.terminadaEm.toISOString(),
    resultado: coleta.resultado,
    novas: coleta.novas,
    atualizadas: coleta.atualizadas,
    semMudanca: coleta.semMudanca,
    erro: coleta.erro,
  };
}
