import type { RequestHandler } from 'express';
import { ID_DA_EXTENSAO } from '@radar/contratos';
import { ErroApi } from './erros';

const NOMES_LOCAIS = new Set(['127.0.0.1', 'localhost']);

// Ouvir em 127.0.0.1 não impede que um site aberto no navegador chame a API:
// Host barra DNS rebinding e Origin barra chamadas vindas de outros sites.
// A extensão "Preencher com o radar" tem ID fixo, então só ela entra entre as extensões.
export function exigirOrigemLocal(portaSite: number): RequestHandler {
  const origensDoSite = new Set([
    `http://127.0.0.1:${portaSite}`,
    `http://localhost:${portaSite}`,
    `chrome-extension://${ID_DA_EXTENSAO}`,
  ]);
  return (req, _res, next) => {
    const nome = (req.headers.host ?? '').replace(/:\d+$/, '');
    if (!NOMES_LOCAIS.has(nome)) {
      throw new ErroApi(403, 'HOST_NAO_PERMITIDO', 'A API só atende endereços locais.');
    }
    const origem = req.headers.origin;
    if (origem !== undefined && !origensDoSite.has(origem)) {
      throw new ErroApi(403, 'ORIGEM_NAO_PERMITIDA', 'A API só atende o site do Radar de Vagas.');
    }
    next();
  };
}
