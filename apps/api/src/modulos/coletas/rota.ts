import { esquemaPedidoColeta, type Coletas } from '@radar/contratos';
import { Router } from 'express';
import { validar } from '../../infra/validar';
import type { ServicoColetas } from './servico';

export function rotaColetas(servico: ServicoColetas): Router {
  const rota = Router();
  rota.post('/', async (req, res) => {
    const { fontes } = validar(esquemaPedidoColeta, req.body);
    const corpo: Coletas = { coletas: await servico.coletar(fontes) };
    res.json(corpo);
  });
  rota.get('/ultimas', async (_req, res) => {
    const corpo: Coletas = { coletas: await servico.ultimas() };
    res.json(corpo);
  });
  return rota;
}
