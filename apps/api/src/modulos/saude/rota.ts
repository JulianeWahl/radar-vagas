import type { Saude } from '@radar/contratos';
import { Router } from 'express';
import { registrarErro } from '../../infra/logs';

export type VerificarBanco = () => Promise<unknown>;

export function rotaSaude(verificarBanco: VerificarBanco): Router {
  const rota = Router();
  rota.get('/', async (_req, res) => {
    let saude: Saude = { api: 'ok', banco: 'ok' };
    try {
      await verificarBanco();
    } catch (erro) {
      registrarErro('Banco não respondeu em /saude', erro);
      saude = { api: 'ok', banco: 'fora' };
    }
    res.status(saude.banco === 'ok' ? 200 : 503).json(saude);
  });
  return rota;
}
