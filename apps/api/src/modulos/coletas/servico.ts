import { FONTE_EMAIL, type Coleta as ColetaContrato } from '@radar/contratos';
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
  // Opcional: sem ele, a coleta é só das fontes do GitHub.
  alertas?: { ler(): Promise<NovaColeta | null> },
): ServicoColetas {
  // Trata o próprio erro: uma fonte fora do ar não derruba as outras.
  async function coletarFonte(fonte: FonteDeVagas): Promise<NovaColeta> {
    const inicio = { fonte: fonte.id, iniciadaEm: new Date(), novas: 0, atualizadas: 0, semMudanca: 0, recebidas: null };
    try {
      const busca = await fonte.buscar();
      const antes = await coletas.recebidasAntes(fonte.id);
      const aviso = avisoDeQueda(busca.vagas.length, antes);
      // Na coleta suspeita, nada é encerrado. A próxima compara com esta e, se a queda continuar, confirma.
      const resumo = await vagas.gravarColetadas(fonte.id, busca, aviso === null);
      return { ...inicio, ...resumo, recebidas: busca.vagas.length, resultado: 'sucesso', erro: null, aviso, terminadaEm: new Date() };
    } catch (erro) {
      registrarErro(`Coleta de ${fonte.id}`, erro);
      const mensagem = erro instanceof ErroFonte ? erro.message : 'Erro inesperado. Veja o terminal da API.';
      return { ...inicio, resultado: 'falha', erro: mensagem, aviso: null, terminadaEm: new Date() };
    }
  }

  return {
    async coletar(ids) {
      const ehEmail = (id: string) => alertas !== undefined && id === FONTE_EMAIL;
      const desconhecida = ids?.find((id) => !ehEmail(id) && !fontes.some((f) => f.id === id));
      if (desconhecida !== undefined) {
        const conhecidas = [...fontes.map((f) => f.id), ...(alertas ? [FONTE_EMAIL] : [])].join(', ');
        throw new ErroApi(400, 'FONTE_DESCONHECIDA', `Não conheço a fonte "${desconhecida}". Use: ${conhecidas}.`);
      }
      const escolhidas = ids ? fontes.filter((f) => ids.includes(f.id)) : fontes;
      const lerEmail = alertas && (!ids || ids.includes(FONTE_EMAIL)) ? alertas.ler() : Promise.resolve(null);
      const [doEmail, ...dasFontes] = await Promise.all([lerEmail, ...escolhidas.map(coletarFonte)]);
      const resultados = doEmail ? [...dasFontes, doEmail] : dasFontes;
      await coletas.registrar(resultados);
      await avaliar();
      return resultados.map(paraContrato);
    },
    ultimas: async () => (await coletas.ultimas()).map(paraContrato),
  };
}

/** Menos da metade das vagas da coleta anterior parece falha da fonte, não vagas encerradas. */
export function avisoDeQueda(recebidas: number, antes: number | null): string | null {
  if (antes === null || recebidas * 2 >= antes) return null;
  return `Coleta suspeita: vieram ${recebidas} vagas, contra ${antes} na coleta anterior. Nenhuma vaga foi marcada como possivelmente encerrada. A próxima coleta confirma.`;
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
    recebidas: coleta.recebidas,
    erro: coleta.erro,
    aviso: coleta.aviso,
  };
}
