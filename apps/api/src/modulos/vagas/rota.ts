import { esquemaEdicaoVaga, esquemaFiltroVagas, esquemaNovaVaga, esquemaPulo } from '@radar/contratos';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { validar } from '../../infra/validar';
import type { ServicoVagas } from './servico';

const esquemaId = z.object({ id: z.coerce.number().int().positive().max(2_147_483_647) });
const lerId = (req: Request) => validar(esquemaId, req.params).id;

export function rotaVagas(servico: ServicoVagas): Router {
  const rota = Router();
  rota.get('/', async (req, res) => {
    res.json(await servico.listar(validar(esquemaFiltroVagas, req.query)));
  });
  rota.post('/', async (req, res) => {
    res.status(201).json(await servico.adicionar(validar(esquemaNovaVaga, req.body)));
  });
  rota.get('/:id', async (req, res) => {
    res.json(await servico.detalhar(lerId(req)));
  });
  rota.patch('/:id', async (req, res) => {
    res.json(await servico.editar(lerId(req), validar(esquemaEdicaoVaga, req.body)));
  });
  rota.post('/:id/pular', async (req, res) => {
    res.json(await servico.pular(lerId(req), validar(esquemaPulo, req.body).motivo));
  });
  rota.post('/:id/desfazer-pulo', async (req, res) => {
    res.json(await servico.desfazerPulo(lerId(req)));
  });
  return rota;
}
