import { esquemaPerfil } from '@radar/contratos';
import { Router } from 'express';
import { validar } from '../../infra/validar';
import type { ServicoPerfil } from './servico';

export function rotaPerfil(servico: ServicoPerfil): Router {
  const rota = Router();
  rota.get('/', async (_req, res) => {
    res.json({ perfil: await servico.ler() });
  });
  rota.put('/', async (req, res) => {
    res.json(await servico.salvar(validar(esquemaPerfil, req.body)));
  });
  return rota;
}
