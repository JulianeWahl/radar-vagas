import type { RespostaErro } from '@radar/contratos';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { registrarErro } from './logs';

export class ErroApi extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    mensagem: string,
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
  if (erro instanceof ErroApi) {
    const corpo: RespostaErro = { erro: { codigo: erro.codigo, mensagem: erro.message } };
    res.status(erro.status).json(corpo);
    return;
  }
  registrarErro(`${req.method} ${req.path}`, erro);
  const corpo: RespostaErro = {
    erro: { codigo: 'ERRO_INTERNO', mensagem: 'Algo falhou na API. Veja o terminal para os detalhes.' },
  };
  res.status(500).json(corpo);
};
