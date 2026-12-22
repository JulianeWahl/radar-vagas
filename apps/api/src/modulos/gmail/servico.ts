import type { DesconexaoGmail, ResultadoDaConexao, SituacaoGmail } from '@radar/contratos';
import { ErroApi } from '../../infra/erros';
import { ErroFonte } from '../../infra/http';
import type { ArquivosGmail, Credencial } from './arquivos';
import type { ClienteGoogle } from './google';
import { concedeuSoLeitura, criarEstado, criarPkce, mesmaConta, montarUrlDeAutorizacao } from './oauth';

export type RetornoDoGoogle = { code?: string | undefined; state?: string | undefined; error?: string | undefined };

export type ServicoGmail = {
  situacao(): Promise<SituacaoGmail>;
  /** Para onde o navegador vai no clique em "Conectar Gmail": o login do Google, ou o motivo de não ir. */
  iniciar(): Promise<{ url: string } | { falha: ResultadoDaConexao }>;
  /** Recebe o retorno do Google e diz como terminou. Só guarda o token se tudo conferir. */
  concluir(retorno: RetornoDoGoogle): Promise<ResultadoDaConexao>;
  desconectar(): Promise<DesconexaoGmail>;
  /** Um token de acesso válido, renovado quando precisa. */
  tokenDeAcesso(): Promise<string>;
};

type Opcoes = {
  arquivos: ArquivosGmail;
  google: ClienteGoogle;
  redirectUri: string;
  contaEsperada: string | null;
  agora?: () => number;
};

const VALIDADE_DO_PEDIDO_MS = 10 * 60 * 1000;
// Renova um pouco antes de vencer, para o token não expirar no meio de uma leitura.
const FOLGA_MS = 60 * 1000;

/** Erros que se resolvem com um clique em "Conectar Gmail": o resultado vira um código para a tela. */
class FalhaNaConexao extends Error {
  constructor(readonly resultado: ResultadoDaConexao) {
    super(resultado);
  }
}

export function criarServicoGmail({ arquivos, google, redirectUri, contaEsperada, agora = Date.now }: Opcoes): ServicoGmail {
  // Fica só na memória: se a API reiniciar no meio do login, basta clicar de novo.
  const pedidos = new Map<string, { verificador: string; criadoEm: number }>();
  let acesso: { token: string; venceEm: number } | null = null;

  async function exigirCredencial(): Promise<Credencial> {
    let credencial: Credencial | null;
    try {
      credencial = await arquivos.lerCredencial();
    } catch (erro) {
      if (erro instanceof ErroApi && erro.codigo === 'GMAIL_CREDENCIAL_INVALIDA') throw new FalhaNaConexao('credencial_invalida');
      throw erro;
    }
    if (!credencial) throw new FalhaNaConexao('sem_credencial');
    return credencial;
  }

  function exigirConta(): string {
    if (!contaEsperada) throw new FalhaNaConexao('sem_conta');
    return contaEsperada;
  }

  function guardarAcesso(token: string, expiraEmSegundos: number): void {
    acesso = { token, venceEm: agora() + expiraEmSegundos * 1000 - FOLGA_MS };
  }

  async function concluirOuFalhar(retorno: RetornoDoGoogle): Promise<void> {
    if (retorno.error) throw new FalhaNaConexao('negado');
    const pedido = retorno.state ? pedidos.get(retorno.state) : undefined;
    // Cada pedido vale uma vez só.
    if (retorno.state) pedidos.delete(retorno.state);
    if (!pedido || !retorno.code || agora() - pedido.criadoEm > VALIDADE_DO_PEDIDO_MS) {
      throw new FalhaNaConexao('pedido_invalido');
    }
    const conta = exigirConta();
    const credencial = await exigirCredencial();

    const token = await google.trocarCodigo({ credencial, codigo: retorno.code, verificador: pedido.verificador, redirectUri });
    const descartar = () => google.revogar(token.refreshToken ?? token.accessToken);
    if (!concedeuSoLeitura(token.escopos)) {
      await descartar();
      throw new FalhaNaConexao('escopo_errado');
    }
    if (!mesmaConta(await google.contaDoToken(token.accessToken), conta)) {
      await descartar();
      throw new FalhaNaConexao('conta_errada');
    }
    // Com prompt=consent o Google sempre manda o token de renovação; sem ele, a conexão não dura.
    if (!token.refreshToken) {
      await descartar();
      throw new FalhaNaConexao('falha');
    }
    await arquivos.salvarToken({ refreshToken: token.refreshToken, conta });
    guardarAcesso(token.accessToken, token.expiraEmSegundos);
  }

  return {
    async situacao() {
      const [credencial, token] = await Promise.all([
        arquivos.lerCredencial().then(Boolean, () => false),
        arquivos.lerToken(),
      ]);
      return { credencial, contaConfigurada: contaEsperada !== null, conectado: token !== null, conta: token?.conta ?? null };
    },

    async iniciar() {
      let conta: string;
      let credencial: Credencial;
      try {
        conta = exigirConta();
        credencial = await exigirCredencial();
      } catch (erro) {
        if (erro instanceof FalhaNaConexao) return { falha: erro.resultado };
        throw erro;
      }
      const agoraMs = agora();
      for (const [estado, { criadoEm }] of pedidos) {
        if (agoraMs - criadoEm > VALIDADE_DO_PEDIDO_MS) pedidos.delete(estado);
      }
      const { verificador, desafio } = criarPkce();
      const estado = criarEstado();
      pedidos.set(estado, { verificador, criadoEm: agoraMs });
      return { url: montarUrlDeAutorizacao({ clientId: credencial.clientId, redirectUri, estado, desafio, conta }) };
    },

    async concluir(retorno) {
      try {
        await concluirOuFalhar(retorno);
        return 'conectado';
      } catch (erro) {
        if (erro instanceof FalhaNaConexao) return erro.resultado;
        throw erro;
      }
    },

    async desconectar() {
      const token = await arquivos.lerToken();
      acesso = null;
      if (!token) return { revogado: true };
      const revogado = await google.revogar(token.refreshToken);
      await arquivos.apagarToken();
      return { revogado };
    },

    async tokenDeAcesso() {
      if (acesso && agora() < acesso.venceEm) return acesso.token;
      const salvo = await arquivos.lerToken();
      if (!salvo) throw new ErroApi(409, 'GMAIL_DESCONECTADO', 'O Gmail não está conectado. Conecte na tela Sistema.');
      const credencial = await arquivos.lerCredencial();
      if (!credencial) throw new ErroApi(409, 'GMAIL_SEM_CREDENCIAL', 'Falta o arquivo dados/gmail-credencial.json.');
      try {
        const novo = await google.renovar(credencial, salvo.refreshToken);
        guardarAcesso(novo.accessToken, novo.expiraEmSegundos);
        return novo.accessToken;
      } catch (erro) {
        // 400 ou 401 do Google aqui quer dizer que a autorização foi revogada ou venceu.
        if (erro instanceof ErroFonte && (erro.status === 400 || erro.status === 401)) {
          await arquivos.apagarToken();
          throw new ErroApi(409, 'GMAIL_RECONECTAR', 'O Google não aceita mais a autorização. Conecte o Gmail de novo na tela Sistema.');
        }
        throw erro;
      }
    },
  };
}
