import { Router } from 'express';
import type { LeitorDeAlertas } from './servico';

export function rotaAlertas(leitor: Pick<LeitorDeAlertas, 'resumo'>): Router {
  const rota = Router();
  rota.get('/', async (_req, res) => {
    res.json(await leitor.resumo());
  });
  return rota;
}
