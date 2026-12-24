import {
  FONTE_TELEGRAM,
  IDADE_PADRAO,
  fonteDoGrupo,
  type DesconexaoTelegram,
  type ReleituraTelegram,
  type SituacaoTelegram,
} from '@radar/contratos';
import { extrairVagas } from '../../dominio/extrair';
import type { VagaColetada } from '../../fontes/fonte';
import { ErroApi } from '../../infra/erros';
import { ErroFonte } from '../../infra/http';
import { registrarErro } from '../../infra/logs';
import type { GrupoTelegram } from '../../gerado/prisma/client';
import type { AvaliarVagas } from '../avaliacao/servico';
import type { NovaColeta } from '../coletas/repositorio';
import type { ArquivosTelegram } from './arquivos';
import type { ClienteTelegram, MensagemDoTelegram, SessaoTelegram } from './cliente';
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
  /** Lê de novo os últimos 30 dias de um grupo escolhido, sem esperar a próxima coleta. */
  reler(grupoId: string): Promise<ReleituraTelegram>;
};

/** Na primeira leitura de um grupo e ao reler, volta o mesmo tanto que a lista de vagas mostra. */
export const DIAS_NA_PRIMEIRA_LEITURA = IDADE_PADRAO;
/** Por grupo e por leitura. Grupos de vagas têm poucas dezenas de mensagens por mês: isso cobre os 30 dias com folga. */
export const MENSAGENS_POR_LEITURA = 1500;
/** Até quantas mensagens a contagem da atividade olha. Passou disso, o grupo está bem vivo. */
export const LIMITE_DA_ATIVIDADE = 3000;

export function criarServicoTelegram(
  arquivos: Pick<ArquivosTelegram, 'lerChaves' | 'temSessao' | 'apagarSessao'>,
  cliente: ClienteTelegram,
  repositorio: RepositorioTelegram,
  gruposIniciais: string[],
  avaliar: AvaliarVagas,
  agora: () => Date = () => new Date(),
): ServicoTelegram {
  const trintaDiasAtras = () => new Date(agora().getTime() - DIAS_NA_PRIMEIRA_LEITURA * 86_400_000);

  /** Lê um grupo, grava as vagas e a atividade dos últimos 30 dias. */
  async function lerGrupo(sessao: SessaoTelegram, grupo: GrupoTelegram, releitura: boolean) {
    const desde = trintaDiasAtras();
    const mensagens = await sessao.mensagens(grupo.id, {
      depoisDe: releitura ? null : grupo.ultimaMensagemId,
      desde,
      limite: MENSAGENS_POR_LEITURA,
    });
    const atividade = await sessao.atividade(grupo.id, desde, LIMITE_DA_ATIVIDADE);
    const vagas = mensagens.flatMap(vagasDaMensagem);
    const resumo = await repositorio.gravarLeitura(
      {
        grupoId: grupo.id,
        fonte: fonteDoGrupo(grupo.nome),
        vagas,
        ultimaMensagemId: mensagens.length > 0 ? Math.max(...mensagens.map((m) => m.id)) : null,
        mensagens: mensagens.length,
        atividade: { mensagens30Dias: atividade.mensagens, ultimaMensagemEm: atividade.ultimaEm },
        releitura,
      },
      agora(),
    );
    return { mensagens: mensagens.length, vagas: vagas.length, resumo };
  }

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
        mensagens30Dias: g.mensagens30Dias,
        ultimaMensagemEm: g.ultimaMensagemEm?.toISOString() ?? null,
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
          // Um grupo com problema (você saiu dele, por exemplo) não impede a leitura dos outros.
          for (const grupo of escolhidos) {
            try {
              const { vagas, resumo } = await lerGrupo(sessao, grupo, false);
              inicio.novas += resumo.novas;
              inicio.atualizadas += resumo.atualizadas;
              inicio.semMudanca += resumo.semMudanca;
              recebidas += vagas;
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

    async reler(grupoId) {
      if ((await arquivos.lerChaves()) === null || !arquivos.temSessao()) {
        throw new ErroApi(409, 'TELEGRAM_DESCONECTADO', 'Conecte o Telegram antes de reler um grupo.');
      }
      const grupo = (await repositorio.listar()).find((g) => g.id === grupoId);
      if (!grupo?.escolhido) {
        throw new ErroApi(404, 'GRUPO_NAO_ESCOLHIDO', 'Esse grupo não está marcado. Marque e salve antes de reler.');
      }
      let lido: Awaited<ReturnType<typeof lerGrupo>>;
      try {
        lido = await cliente.usar((sessao) => lerGrupo(sessao, grupo, true));
      } catch (erro) {
        if (erro instanceof ErroApi) throw erro;
        registrarErro(`Releitura do grupo do Telegram ${grupo.id}`, erro);
        const mensagem = erro instanceof ErroFonte ? erro.message : 'Não consegui ler o grupo. Veja o terminal da API.';
        throw new ErroApi(502, 'TELEGRAM_FALHOU', mensagem);
      }
      // As vagas novas entram sem nota: avalia já, como depois de uma coleta.
      if (lido.resumo.novas > 0) await avaliar();
      return { situacao: await situacao(), mensagens: lido.mensagens, vagas: lido.vagas, novas: lido.resumo.novas };
    },
  };
}

/** As vagas de uma mensagem. Uma mensagem com várias vagas gera um id para cada uma. */
export function vagasDaMensagem(mensagem: MensagemDoTelegram): VagaColetada[] {
  // Imagem sem legenda não tem o que ler (a leitura da imagem fica para depois).
  if (mensagem.texto.trim() === '') return [];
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
