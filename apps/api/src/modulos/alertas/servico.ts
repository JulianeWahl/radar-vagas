import { FONTE_EMAIL, type ResumoAlertas } from '@radar/contratos';
import { BUSCA_DE_ALERTAS, interpretarAlerta } from '../../fontes/alertas';
import { ErroApi } from '../../infra/erros';
import { ErroFonte } from '../../infra/http';
import { registrarErro } from '../../infra/logs';
import type { NovaColeta } from '../coletas/repositorio';
import type { ClienteGoogle } from '../gmail/google';
import type { ServicoGmail } from '../gmail/servico';
import type { RepositorioAlertas } from './repositorio';

export type LeitorDeAlertas = {
  /** null quando o Gmail não está conectado: aí não há o que registrar. */
  ler(): Promise<NovaColeta | null>;
  resumo(): Promise<ResumoAlertas>;
};

// Uma leitura por vez basta: o que sobrar fica para a próxima, porque só os e-mails novos são lidos.
const POR_LEITURA = 50;

export function criarLeitorDeAlertas(
  gmail: Pick<ServicoGmail, 'situacao' | 'tokenDeAcesso'>,
  google: Pick<ClienteGoogle, 'listarMensagens' | 'lerMensagemBruta'>,
  repositorio: RepositorioAlertas,
): LeitorDeAlertas {
  return {
    async ler() {
      const inicio = { fonte: FONTE_EMAIL, iniciadaEm: new Date(), novas: 0, atualizadas: 0, semMudanca: 0 };
      let recebidas = 0;
      let naoReconhecidos = 0;
      try {
        if (!(await gmail.situacao()).conectado) return null;
        const token = await gmail.tokenDeAcesso();
        const ids = await google.listarMensagens(token, BUSCA_DE_ALERTAS, POR_LEITURA);
        const lidos = await repositorio.idsJaLidos(ids);
        // O Gmail lista do mais novo para o mais antigo. Lendo o mais antigo primeiro, a primeira origem de uma vaga é a mais antiga.
        for (const id of ids.filter((id) => !lidos.has(id)).reverse()) {
          const alerta = interpretarAlerta(await google.lerMensagemBruta(token, id));
          const gravado = await repositorio.gravar(id, alerta);
          inicio.novas += gravado.novas;
          inicio.atualizadas += gravado.atualizadas;
          inicio.semMudanca += gravado.semMudanca;
          recebidas += alerta.vagas?.length ?? 0;
          if (!alerta.vagas) naoReconhecidos++;
        }
      } catch (erro) {
        registrarErro('Leitura dos alertas por e-mail', erro);
        const mensagem = erro instanceof ErroApi || erro instanceof ErroFonte ? erro.message : 'Erro inesperado. Veja o terminal da API.';
        // O que já foi gravado fica: a próxima leitura continua de onde parou.
        return { ...inicio, recebidas, resultado: 'falha', erro: mensagem, aviso: null, terminadaEm: new Date() };
      }
      const aviso =
        naoReconhecidos > 0
          ? `${naoReconhecidos} alerta(s) num formato que o radar não reconhece. Nada foi inventado: veja a lista na tela Sistema.`
          : null;
      return { ...inicio, recebidas, resultado: 'sucesso', erro: null, aviso, terminadaEm: new Date() };
    },

    async resumo() {
      const [ultimaLeitura, lidos, naoReconhecidos] = await Promise.all([
        repositorio.ultimaLeitura(),
        repositorio.quantosLidos(),
        repositorio.naoReconhecidos(10),
      ]);
      return {
        ultimaLeitura: ultimaLeitura?.toISOString() ?? null,
        lidos,
        naoReconhecidos: naoReconhecidos.map((email) => ({ ...email, recebidoEm: email.recebidoEm.toISOString() })),
      };
    },
  };
}
