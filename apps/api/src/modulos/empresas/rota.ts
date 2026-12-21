import { Router } from 'express';
import type { LerEmpresas } from './arquivo';

/** Na ordem do arquivo, que é a ordem que a usuária escolheu. */
export function rotaEmpresas(lerEmpresas: LerEmpresas): Router {
  const rota = Router();
  rota.get('/', async (_req, res) => {
    res.json(await lerEmpresas());
  });
  return rota;
}
