import { esquemaNovaVaga } from '@radar/contratos';
import { Router } from 'express';
import { validar } from '../../infra/validar';
import type { ServicoVagas } from './servico';

export function rotaVagas(servico: ServicoVagas): Router {
  const rota = Router();
  rota.post('/', async (req, res) => {
    res.status(201).json(await servico.adicionar(validar(esquemaNovaVaga, req.body)));
  });
  return rota;
}
