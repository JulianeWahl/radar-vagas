import { esquemaEdicaoVaga, esquemaFiltroVagas, esquemaLinkDaVaga, esquemaNovaVaga, esquemaPulo } from '@radar/contratos';
import { Router } from 'express';
import { lerId, validar } from '../../infra/validar';
import type { ServicoVagas } from './servico';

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
  rota.put('/:id/link', async (req, res) => {
    res.json(await servico.colarLink(lerId(req), validar(esquemaLinkDaVaga, req.body).url));
  });
  rota.post('/:id/pular', async (req, res) => {
    res.json(await servico.pular(lerId(req), validar(esquemaPulo, req.body).motivo));
  });
  rota.post('/:id/desfazer-pulo', async (req, res) => {
    res.json(await servico.desfazerPulo(lerId(req)));
  });
  return rota;
}
