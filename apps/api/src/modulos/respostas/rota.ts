import { esquemaEdicaoResposta, esquemaFiltroRespostas } from '@radar/contratos';
import { Router } from 'express';
import { lerId, validar } from '../../infra/validar';
import type { ServicoRespostas } from './servico';

export function rotaRespostas(servico: ServicoRespostas): Router {
  const rota = Router();
  rota.get('/:id/respostas', async (req, res) => {
    res.json(await servico.preparar(lerId(req), validar(esquemaFiltroRespostas, req.query).idioma));
  });
  rota.put('/:id/respostas', async (req, res) => {
    res.json(await servico.salvar(lerId(req), validar(esquemaEdicaoResposta, req.body)));
  });
  return rota;
}
