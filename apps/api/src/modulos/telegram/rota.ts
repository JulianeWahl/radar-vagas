import { esquemaEscolhaDeGrupos, esquemaIdDoGrupo } from '@radar/contratos';
import { Router } from 'express';
import { validar } from '../../infra/validar';
import type { ServicoTelegram } from './servico';

export function rotaTelegram(servico: Omit<ServicoTelegram, 'ler'>): Router {
  const rota = Router();
  rota.get('/', async (_req, res) => {
    res.json(await servico.situacao());
  });
  rota.post('/grupos/atualizar', async (_req, res) => {
    res.json(await servico.atualizarGrupos());
  });
  rota.put('/grupos', async (req, res) => {
    res.json(await servico.escolher(validar(esquemaEscolhaDeGrupos, req.body).ids));
  });
  rota.post('/grupos/:id/reler', async (req, res) => {
    res.json(await servico.reler(validar(esquemaIdDoGrupo, req.params.id)));
  });
  rota.post('/desconectar', async (_req, res) => {
    res.json(await servico.desconectar());
  });
  return rota;
}
