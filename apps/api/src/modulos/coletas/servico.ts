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
  // Leitores de mensagens (alertas por e-mail, grupos do Telegram). Devolvem null quando não estão conectados.
  leitores: LeitorDeMensagens[] = [],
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
      const conhecidas = [...fontes.map((f) => f.id), ...leitores.map((l) => l.id)];
      const desconhecida = ids?.find((id) => !conhecidas.includes(id));
      if (desconhecida !== undefined) {
        throw new ErroApi(400, 'FONTE_DESCONHECIDA', `Não conheço a fonte "${desconhecida}". Use: ${conhecidas.join(', ')}.`);
      }
      const escolhidas = ids ? fontes.filter((f) => ids.includes(f.id)) : fontes;
      const lidos = leitores.filter((l) => !ids || ids.includes(l.id)).map((l) => l.ler());
      const [dasFontes, dosLeitores] = await Promise.all([Promise.all(escolhidas.map(coletarFonte)), Promise.all(lidos)]);
      const resultados = [...dasFontes, ...dosLeitores.filter((c) => c !== null)];
      await coletas.registrar(resultados);
      await avaliar();
      return resultados.map(paraContrato);
    },
    ultimas: async () => (await coletas.ultimas()).map(paraContrato),
  };
}

export type LeitorDeMensagens = { readonly id: string; ler(): Promise<NovaColeta | null> };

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
