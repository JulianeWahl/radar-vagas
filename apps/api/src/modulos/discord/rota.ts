import { Router } from 'express';
import type { ServicoDiscord } from './servico';

export function rotaDiscord(servico: Omit<ServicoDiscord, 'ler'>): Router {
  const rota = Router();
  rota.get('/', async (_req, res) => {
    res.json(await servico.situacao());
  });
  rota.post('/reler', async (_req, res) => {
    res.json(await servico.reler());
  });
  return rota;
}
