import type { RequestHandler } from 'express';
import { ErroApi } from './erros';

const ORIGENS_DO_SITE = new Set(['http://127.0.0.1:5173', 'http://localhost:5173']);
const NOMES_LOCAIS = new Set(['127.0.0.1', 'localhost']);

// Ouvir em 127.0.0.1 não impede que um site aberto no navegador chame a API:
// Host barra DNS rebinding e Origin barra chamadas vindas de outros sites.
export const exigirOrigemLocal: RequestHandler = (req, _res, next) => {
  const nome = (req.headers.host ?? '').replace(/:\d+$/, '');
  if (!NOMES_LOCAIS.has(nome)) {
    throw new ErroApi(403, 'HOST_NAO_PERMITIDO', 'A API só atende endereços locais.');
  }
  const origem = req.headers.origin;
  if (origem !== undefined && !ORIGENS_DO_SITE.has(origem)) {
    throw new ErroApi(403, 'ORIGEM_NAO_PERMITIDA', 'A API só atende o site do Radar de Vagas.');
  }
  next();
};
