import type { RequestHandler } from 'express';
import { ErroApi } from './erros';

// Um formulário de outro site só escapa do preflight se não enviar JSON.
export const exigirJson: RequestHandler = (req, _res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD' && !req.is('application/json')) {
    throw new ErroApi(415, 'TIPO_NAO_ACEITO', 'Envie os dados em JSON.');
  }
  next();
};
