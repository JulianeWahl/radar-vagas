import { esquemaPedidoDaExtensao } from '@radar/contratos';
import { Router } from 'express';
import { validar } from '../../infra/validar';
import type { ServicoExtensao } from './servico';

export function rotaExtensao(servico: ServicoExtensao): Router {
  const rota = Router();
  // POST para o endereço da aba ir no corpo, e não na URL.
  rota.post('/preenchimento', async (req, res) => {
    res.json(await servico.buscar(validar(esquemaPedidoDaExtensao, req.body)));
  });
  return rota;
}
