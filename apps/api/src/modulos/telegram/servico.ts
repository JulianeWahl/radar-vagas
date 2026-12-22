import { FONTE_TELEGRAM, fonteDoGrupo, type DesconexaoTelegram, type SituacaoTelegram } from '@radar/contratos';
import { extrairVagas } from '../../dominio/extrair';
import type { VagaColetada } from '../../fontes/fonte';
import { ErroApi } from '../../infra/erros';
import { ErroFonte } from '../../infra/http';
import { registrarErro } from '../../infra/logs';
import type { NovaColeta } from '../coletas/repositorio';
import type { ArquivosTelegram } from './arquivos';
import type { ClienteTelegram, MensagemDoTelegram } from './cliente';
import type { RepositorioTelegram } from './repositorio';

export type ServicoTelegram = {
  /** Só lê o que está salvo: não conecta ao Telegram. */
  situacao(): Promise<SituacaoTelegram>;
  /** Busca no Telegram a lista dos grupos em que você está. */
  atualizarGrupos(): Promise<SituacaoTelegram>;
  escolher(ids: string[]): Promise<SituacaoTelegram>;
  /** Encerra a sessão no Telegram e apaga o arquivo dela, mesmo se o Telegram não responder. */
  desconectar(): Promise<DesconexaoTelegram>;
  /** Lê as mensagens novas dos grupos escolhidos. Null quando o Telegram não está conectado. */
  ler(): Promise<NovaColeta | null>;
};

/** Na primeira leitura de um grupo, volta só alguns dias: o resto é antigo para virar vaga. */
export const DIAS_NA_PRIMEIRA_LEITURA = 3;
/** Por grupo e por leitura. O que passar fica para a próxima, porque só as mensagens novas são lidas. */
export const MENSAGENS_POR_LEITURA = 300;

export function criarServicoTelegram(
  arquivos: Pick<ArquivosTelegram, 'lerChaves' | 'temSessao' | 'apagarSessao'>,
  cliente: ClienteTelegram,
  repositorio: RepositorioTelegram,
  gruposIniciais: string[],
  agora: () => Date = () => new Date(),
): ServicoTelegram {
  async function situacao(): Promise<SituacaoTelegram> {
    const [chaves, grupos] = await Promise.all([arquivos.lerChaves(), repositorio.listar()]);
    const lidos = grupos.flatMap((g) => (g.lidoEm ? [g.lidoEm.getTime()] : []));
    return {
      estado: chaves === null ? 'sem_chaves' : arquivos.temSessao() ? 'conectado' : 'desconectado',
      grupos: grupos.map((g) => ({
        id: g.id,
        nome: g.nome,
        escolhido: g.escolhido,
        lidoEm: g.lidoEm?.toISOString() ?? null,
        mensagensLidas: g.mensagensLidas,
        vagasEncontradas: g.vagasEncontradas,
      })),
      ultimaLeitura: lidos.length > 0 ? new Date(Math.max(...lidos)).toISOString() : null,
    };
  }

  return {
    situacao,

    async atualizarGrupos() {
      const grupos = await cliente.usar((sessao) => sessao.grupos());
      await repositorio.sincronizar(grupos, gruposIniciais);
      return situacao();
    },

    async escolher(ids) {
      const conhecidos = new Set((await repositorio.listar()).map((g) => g.id));
      const desconhecido = ids.find((id) => !conhecidos.has(id));
      if (desconhecido !== undefined) {
        throw new ErroApi(400, 'GRUPO_DESCONHECIDO', 'Um dos grupos não está mais na lista. Atualize a lista e escolha de novo.');
      }
      await repositorio.escolher(ids);
      return situacao();
    },

    async desconectar() {
      let encerradaNoTelegram = true;
      if (arquivos.temSessao()) {
        // Encerra no Telegram também. Se não der (sem internet, sessão já encerrada), apaga a cópia local mesmo assim.
        // No log vai só a mensagem do erro, nunca o objeto inteiro.
        await cliente.usar((sessao) => sessao.sair()).catch((erro: unknown) => {
          encerradaNoTelegram = false;
          registrarErro('Encerrar a sessão do Telegram', erro instanceof Error ? erro.message : 'erro desconhecido');
        });
        await arquivos.apagarSessao();
      }
      return { ...(await situacao()), encerradaNoTelegram };
    },

    async ler() {
      const inicio = { fonte: FONTE_TELEGRAM, iniciadaEm: agora(), novas: 0, atualizadas: 0, semMudanca: 0 };
      if ((await arquivos.lerChaves()) === null || !arquivos.temSessao()) return null;
      const escolhidos = (await repositorio.listar()).filter((g) => g.escolhido);
      if (escolhidos.length === 0) return null;

      let recebidas = 0;
      const falhas: string[] = [];
      try {
        await cliente.usar(async (sessao) => {
          const desde = new Date(agora().getTime() - DIAS_NA_PRIMEIRA_LEITURA * 86_400_000);
          // Um grupo com problema (você saiu dele, por exemplo) não impede a leitura dos outros.
          for (const grupo of escolhidos) {
            try {
              const mensagens = await sessao.mensagens(grupo.id, { depoisDe: grupo.ultimaMensagemId, desde, limite: MENSAGENS_POR_LEITURA });
              const vagas = mensagens.flatMap(vagasDaMensagem);
              const resumo = await repositorio.gravarLeitura(
                {
                  grupoId: grupo.id,
                  fonte: fonteDoGrupo(grupo.nome),
                  vagas,
                  ultimaMensagemId: mensagens.length > 0 ? Math.max(...mensagens.map((m) => m.id)) : null,
                  mensagens: mensagens.length,
                },
                agora(),
              );
              inicio.novas += resumo.novas;
              inicio.atualizadas += resumo.atualizadas;
              inicio.semMudanca += resumo.semMudanca;
              recebidas += vagas.length;
            } catch (erro) {
              if (erro instanceof ErroApi) throw erro;
              registrarErro(`Leitura do grupo do Telegram ${grupo.id}`, erro);
              falhas.push(grupo.nome);
            }
          }
        });
      } catch (erro) {
        registrarErro('Leitura do Telegram', erro);
        const mensagem = erro instanceof ErroApi || erro instanceof ErroFonte ? erro.message : 'Erro inesperado. Veja o terminal da API.';
        return { ...inicio, recebidas, resultado: 'falha', erro: mensagem, aviso: null, terminadaEm: agora() };
      }
      const aviso = falhas.length > 0 ? `Não consegui ler: ${falhas.join(', ')}. Veja o terminal da API.` : null;
      return { ...inicio, recebidas, resultado: 'sucesso', erro: null, aviso, terminadaEm: agora() };
    },
  };
}

/** As vagas de uma mensagem. Uma mensagem com várias vagas gera um id para cada uma. */
export function vagasDaMensagem(mensagem: MensagemDoTelegram): VagaColetada[] {
  const vagas = extrairVagas(mensagem.texto);
  return vagas.map((vaga, indice) => ({
    idExterno: vagas.length > 1 ? `${mensagem.id}#${indice + 1}` : String(mensagem.id),
    url: mensagem.link,
    urlCandidatura: vaga.link,
    titulo: vaga.titulo,
    empresa: vaga.empresa,
    local: vaga.local,
    modelo: vaga.modelo,
    niveis: vaga.niveis,
    tags: [],
    descricao: vaga.descricao,
    // Mensagem curta, escrita por alguém do grupo: a nota é parcial.
    resumida: true,
    publicadaEm: mensagem.data,
  }));
}
