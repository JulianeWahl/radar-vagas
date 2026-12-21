import type { RespostaErro } from '@radar/contratos';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { registrarErro } from './logs';

export class ErroApi extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    mensagem: string,
    readonly campos?: Record<string, string[]>,
  ) {
    super(mensagem);
  }
}

export const rotaNaoEncontrada: RequestHandler = (req) => {
  throw new ErroApi(404, 'ROTA_NAO_ENCONTRADA', `Não existe a rota ${req.method} ${req.path}.`);
};

// O Express reconhece um tratador de erros pelos quatro parâmetros.
export const tratarErros: ErrorRequestHandler = (erro: unknown, req, res, next) => {
  if (res.headersSent) {
    next(erro);
    return;
  }
  const conhecido = erro instanceof ErroApi ? erro : traduzirErroDeCorpo(erro);
  if (conhecido) {
    const { codigo, message: mensagem, campos } = conhecido;
    const corpo: RespostaErro = { erro: { codigo, mensagem, ...(campos && { campos }) } };
    res.status(conhecido.status).json(corpo);
    return;
  }
  registrarErro(`${req.method} ${req.path}`, erro);
  const corpo: RespostaErro = {
    erro: { codigo: 'ERRO_INTERNO', mensagem: 'Algo falhou na API. Veja o terminal para os detalhes.' },
  };
  res.status(500).json(corpo);
};

// O leitor de JSON do Express identifica o problema pelo campo "type".
function traduzirErroDeCorpo(erro: unknown): ErroApi | undefined {
  if (!(erro instanceof Error) || !('type' in erro)) return undefined;
  if (erro.type === 'entity.too.large') {
    return new ErroApi(413, 'CORPO_GRANDE_DEMAIS', 'O conteúdo enviado é grande demais.');
  }
  if (erro.type === 'entity.parse.failed') {
    return new ErroApi(400, 'JSON_INVALIDO', 'O corpo da requisição não é um JSON válido.');
  }
  return undefined;
}
