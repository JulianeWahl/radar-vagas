import { TelegramClient, tl, type Message } from '@mtcute/node';
import { ErroApi } from '../../infra/erros';
import { ErroFonte } from '../../infra/http';
import type { ArquivosTelegram } from './arquivos';

/*
 * O único arquivo que fala com o Telegram. Ele só LÊ: lista os grupos em que você já está e lê o histórico deles.
 * Nunca envia, responde, entra, sai nem marca mensagem como lida. O teste limites.test.ts confere os métodos usados.
 */

export type GrupoDoTelegram = { id: string; nome: string };

export type MensagemDoTelegram = {
  id: number;
  data: Date;
  /** O texto, com os links escondidos em palavras escritos por extenso no fim. */
  texto: string;
  /** O link da mensagem no Telegram. */
  link: string;
};

export type LeituraDoGrupo = {
  /** Só mensagens com id maior que este. Null na primeira leitura. */
  depoisDe: number | null;
  /** Na primeira leitura, não volta antes desta data. */
  desde: Date;
  limite: number;
};

export type SessaoTelegram = {
  grupos(): Promise<GrupoDoTelegram[]>;
  mensagens(grupoId: string, leitura: LeituraDoGrupo): Promise<MensagemDoTelegram[]>;
  /** Encerra esta sessão no Telegram, como "Encerrar sessão" em Dispositivos. */
  sair(): Promise<void>;
};

export type ClienteTelegram = {
  /** Abre a sessão salva, faz o pedido e fecha. Um pedido por vez. */
  usar<T>(fazer: (sessao: SessaoTelegram) => Promise<T>): Promise<T>;
};

const TIPOS_DE_GRUPO = new Set(['group', 'supergroup', 'gigagroup', 'channel']);

export function criarClienteTelegram(arquivos: ArquivosTelegram): ClienteTelegram {
  let fila: Promise<unknown> = Promise.resolve();

  async function abrir<T>(fazer: (sessao: SessaoTelegram) => Promise<T>): Promise<T> {
    const chaves = await arquivos.lerChaves();
    if (!chaves) throw semChaves();
    if (!arquivos.temSessao()) throw desconectado();
    const tg = new TelegramClient({
      apiId: chaves.apiId,
      apiHash: chaves.apiHash,
      storage: arquivos.caminhoDaSessao,
      // Sem receber atualizações em tempo real: o radar só lê o histórico quando coleta.
      disableUpdates: true,
      // 0 desliga o log do mtcute: ele poderia imprimir dados da conta no terminal.
      logLevel: 0,
    });
    try {
      await tg.connect();
      await tg.getMe();
      return await fazer(sessao(tg));
    } catch (erro) {
      throw traduzir(erro);
    } finally {
      await tg.destroy().catch((erro: unknown) => console.warn('Telegram: não fechou a conexão.', erro instanceof Error ? erro.message : erro));
    }
  }

  return {
    usar(fazer) {
      const vez = fila.then(() => abrir(fazer));
      fila = vez.catch(() => undefined);
      return vez;
    },
  };
}

function sessao(tg: TelegramClient): SessaoTelegram {
  return {
    async grupos() {
      const grupos: GrupoDoTelegram[] = [];
      for await (const dialogo of tg.iterDialogs({ archived: 'keep' })) {
        const par = dialogo.peer;
        if (par.type === 'chat' && TIPOS_DE_GRUPO.has(par.chatType)) grupos.push({ id: String(par.id), nome: par.title });
      }
      return grupos;
    },

    async mensagens(grupoId, { depoisDe, desde, limite }) {
      const lidas: MensagemDoTelegram[] = [];
      // Do mais novo para o mais antigo. Na primeira leitura, para na data; nas outras, no id da última lida.
      for await (const mensagem of tg.iterHistory(Number(grupoId), { minId: depoisDe ?? 0, limit: limite })) {
        if (depoisDe === null && mensagem.date < desde) break;
        if (mensagem.isService) continue;
        const texto = textoCompleto(mensagem);
        if (texto.trim() === '') continue;
        lidas.push({ id: mensagem.id, data: mensagem.date, texto, link: mensagem.link });
      }
      return lidas.reverse();
    },

    async sair() {
      await tg.logOut();
    },
  };
}

// "Candidate-se aqui" com o link escondido na palavra: o link vai por extenso no fim, para o radar achar.
function textoCompleto(mensagem: Message): string {
  const escondidos = mensagem.entities.flatMap((entidade) => (entidade.params.kind === 'text_link' ? [entidade.params.url] : []));
  return escondidos.length > 0 ? `${mensagem.text}\n\n${escondidos.join('\n')}` : mensagem.text;
}

function semChaves(): ErroApi {
  return new ErroApi(409, 'TELEGRAM_SEM_CHAVES', 'Falta configurar o Telegram. Siga os passos na tela Sistema.');
}

function desconectado(): ErroApi {
  return new ErroApi(409, 'TELEGRAM_DESCONECTADO', 'O Telegram não está conectado. Rode npm run telegram:entrar no terminal.');
}

function traduzir(erro: unknown): Error {
  if (erro instanceof ErroApi) return erro;
  if (tl.RpcError.is(erro)) {
    if (erro.code === 401) return desconectado();
    if (erro.code === 420) return new ErroFonte('limite', 'O Telegram pediu para esperar antes de ler de novo. A próxima coleta tenta outra vez.');
    if (erro.code >= 500) return new ErroFonte('5xx', 'O Telegram está com problema agora. A próxima coleta tenta outra vez.');
    return new ErroFonte('4xx', `O Telegram recusou a leitura (${erro.text}).`);
  }
  if (erro instanceof Error && /ECONN|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|network|socket/i.test(erro.message)) {
    return new ErroFonte('rede', 'Sem conexão com o Telegram. Confira a internet; a próxima coleta tenta outra vez.');
  }
  return erro instanceof Error ? erro : new Error(String(erro));
}
