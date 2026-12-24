import { FONTE_DISCORD, fonteDoCanal, type ReleituraDiscord, type SituacaoCanalDiscord, type SituacaoDiscord } from '@radar/contratos';
import { ErroApi } from '../../infra/erros';
import { ErroFonte } from '../../infra/http';
import { registrarErro } from '../../infra/logs';
import type { AvaliarVagas } from '../avaliacao/servico';
import type { NovaColeta } from '../coletas/repositorio';
import { idDoMomento, momentoDoId, type ClienteDiscord } from './cliente';
import type { RepositorioDiscord } from './repositorio';
import { semConteudo, vagasDaMensagemDoDiscord } from './vagas';

export type ServicoDiscord = {
  /** Só lê o que está salvo: não conecta ao Discord. */
  situacao(): Promise<SituacaoDiscord>;
  /** Lê as mensagens novas de cada canal. Null quando o Discord não está configurado. */
  ler(): Promise<NovaColeta | null>;
  /** Lê de novo os últimos 30 dias de cada canal, sem esperar a próxima coleta. */
  reler(): Promise<ReleituraDiscord>;
};

/** Na primeira leitura, volta 7 dias. */
export const DIAS_NA_PRIMEIRA_LEITURA = 7;
export const DIAS_DA_RELEITURA = 30;
/** Por leitura. O Vaguinhas posta poucas dezenas por dia em cada nível. */
export const MENSAGENS_POR_LEITURA = 1500;
/** Até quantas mensagens a contagem dos 30 dias olha. */
export const LIMITE_DA_ATIVIDADE = 3000;

const DIA = 86_400_000;
const AVISO_SEM_CONTEUDO =
  'As mensagens chegaram vazias: ligue o "Message Content Intent" do bot no Discord Developer Portal (Bot → Privileged Gateway Intents) e clique em Reler.';

/** O padrão (DISCORD_LIGADO diferente de "sim"): não conecta ao Discord nem lê o banco. */
export function criarServicoDiscordDesligado(): ServicoDiscord {
  return {
    situacao: () =>
      Promise.resolve({ estado: 'desligado', canais: [], canaisIgnorados: 0 }),
    ler: () => Promise.resolve(null),
    reler: () =>
      Promise.reject(new ErroApi(409, 'DISCORD_DESLIGADO', 'O leitor do Discord está desligado. Para usar, ponha DISCORD_LIGADO=sim no .env.')),
  };
}

export function criarServicoDiscord(
  configuracao: { canais: string[]; ignorados: number } | null,
  cliente: ClienteDiscord | null,
  repositorio: RepositorioDiscord,
  avaliar: AvaliarVagas,
  agora: () => Date = () => new Date(),
): ServicoDiscord {
  async function situacaoDoCanal(canalId: string): Promise<SituacaoCanalDiscord> {
    const canal = await repositorio.ler(canalId);
    return {
      canalId,
      canal: canal?.nome ?? null,
      lidoEm: canal?.lidoEm?.toISOString() ?? null,
      mensagensLidas: canal?.mensagensLidas ?? 0,
      vagasEncontradas: canal?.vagasEncontradas ?? 0,
      mensagens30Dias: canal?.mensagens30Dias ?? null,
      ultimaMensagemEm: canal?.ultimaMensagemEm?.toISOString() ?? null,
    };
  }

  async function situacao(): Promise<SituacaoDiscord> {
    return {
      estado: configuracao && cliente ? 'configurado' : 'sem_configuracao',
      canais: await Promise.all((configuracao?.canais ?? []).map(situacaoDoCanal)),
      canaisIgnorados: configuracao?.ignorados ?? 0,
    };
  }

  /** Lê os canais um depois do outro (o Discord limita as consultas). Um canal com erro não impede os outros. */
  async function lerCanais(discord: ClienteDiscord, canais: string[], releitura: boolean) {
    const lidos: Awaited<ReturnType<typeof lerCanal>>[] = [];
    const falhas: string[] = [];
    for (const canalId of canais) {
      try {
        lidos.push(await lerCanal(canalId, discord, releitura));
      } catch (erro) {
        // Só a mensagem: o objeto do erro poderia carregar a requisição inteira.
        registrarErro(`Leitura do canal ${canalId} do Discord`, erro instanceof Error ? erro.message : 'erro desconhecido');
        const motivo = erro instanceof ErroFonte || erro instanceof ErroApi ? erro.message : 'Erro inesperado. Veja o terminal da API.';
        falhas.push(canais.length > 1 ? `Canal ${canalId}: ${motivo}` : motivo);
      }
    }
    const soma = (campo: 'novas' | 'atualizadas' | 'semMudanca') => lidos.reduce((total, l) => total + l.resumo[campo], 0);
    const avisos = [...new Set(lidos.flatMap((l) => l.aviso ?? []))];
    return {
      lidos: lidos.length,
      mensagens: lidos.reduce((total, l) => total + l.mensagens, 0),
      vagas: lidos.reduce((total, l) => total + l.vagas, 0),
      resumo: { novas: soma('novas'), atualizadas: soma('atualizadas'), semMudanca: soma('semMudanca') },
      falhas,
      avisos,
    };
  }

  /** Lê o canal, grava as vagas e a atividade dos últimos 30 dias. */
  async function lerCanal(canalId: string, discord: ClienteDiscord, releitura: boolean) {
    const momento = agora();
    const trintaDias = idDoMomento(new Date(momento.getTime() - DIAS_DA_RELEITURA * DIA));
    const salvo = await repositorio.ler(canalId);
    const desde = releitura
      ? trintaDias
      : (salvo?.ultimaMensagemId ?? idDoMomento(new Date(momento.getTime() - DIAS_NA_PRIMEIRA_LEITURA * DIA)));

    const canal = await discord.canal(canalId);
    const mensagens = await discord.mensagens(canalId, desde, MENSAGENS_POR_LEITURA);
    // Na releitura, as mensagens já são as dos 30 dias: não precisa contar de novo.
    const doMes = releitura && mensagens.length < MENSAGENS_POR_LEITURA ? mensagens.length : (await discord.mensagens(canalId, trintaDias, LIMITE_DA_ATIVIDADE)).length;
    const vagas = mensagens.flatMap(vagasDaMensagemDoDiscord);
    const resumo = await repositorio.gravarLeitura(
      {
        canalId,
        nome: canal.nome,
        fonte: fonteDoCanal(canal.nome ?? canalId),
        vagas,
        ultimaMensagemId: mensagens.at(-1)?.id ?? null,
        mensagens: mensagens.length,
        atividade: { mensagens30Dias: doMes, ultimaMensagemEm: canal.ultimaMensagemId ? momentoDoId(canal.ultimaMensagemId) : null },
        releitura,
      },
      momento,
    );
    const vazias = mensagens.length > 0 && mensagens.every(semConteudo);
    return { mensagens: mensagens.length, vagas: vagas.length, resumo, aviso: vazias ? AVISO_SEM_CONTEUDO : null };
  }

  return {
    situacao,

    async ler() {
      if (!configuracao || !cliente) return null;
      const inicio = { fonte: FONTE_DISCORD, iniciadaEm: agora() };
      const lido = await lerCanais(cliente, configuracao.canais, false);
      if (lido.lidos === 0) {
        return { ...inicio, novas: 0, atualizadas: 0, semMudanca: 0, recebidas: 0, resultado: 'falha', erro: lido.falhas.join(' '), aviso: null, terminadaEm: agora() };
      }
      const aviso = [...lido.falhas, ...lido.avisos].join(' ') || null;
      return { ...inicio, ...lido.resumo, recebidas: lido.vagas, resultado: 'sucesso', erro: null, aviso, terminadaEm: agora() };
    },

    async reler() {
      if (!configuracao || !cliente) {
        throw new ErroApi(409, 'DISCORD_SEM_CONFIGURACAO', 'Falta DISCORD_TOKEN ou DISCORD_CANAL no .env. Siga os passos na tela Sistema.');
      }
      const lido = await lerCanais(cliente, configuracao.canais, true);
      if (lido.lidos === 0) throw new ErroApi(502, 'DISCORD_FALHOU', lido.falhas.join(' '));
      // As vagas novas entram sem nota: avalia já, como depois de uma coleta.
      if (lido.resumo.novas > 0) await avaliar();
      const aviso = [...lido.falhas, ...lido.avisos].join(' ') || null;
      return { situacao: await situacao(), mensagens: lido.mensagens, vagas: lido.vagas, novas: lido.resumo.novas, aviso };
    },
  };
}
