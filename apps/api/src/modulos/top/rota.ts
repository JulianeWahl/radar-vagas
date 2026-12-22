import { Router } from 'express';
import type { ServicoTop } from './servico';

export function rotaTop(servico: ServicoTop): Router {
  const rota = Router();
  rota.get('/', async (_req, res) => {
    res.json(await servico.hoje());
  });
  return rota;
}
