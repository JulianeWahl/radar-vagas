import { esquemaPedidoDeExportacao, esquemaPedidoDeImportacao } from '@radar/contratos';
import express, { Router } from 'express';
import { exigirJson } from '../../infra/json';
import { validar } from '../../infra/validar';
import type { ServicoSincronizacao } from './servico';

// A senha chega no corpo e só passa pelo serviço: nunca vai para log, resposta ou arquivo.
export function rotaSincronizacao(servico: ServicoSincronizacao): Router {
  const rota = Router();
  // O pacote leva os currículos, então o limite é maior que o das outras rotas.
  rota.use(exigirJson, express.json({ limit: '85mb' }));
  rota.get('/', async (_req, res) => {
    res.json(await servico.estado());
  });
  rota.post('/exportar', async (req, res) => {
    res.json(await servico.exportar(validar(esquemaPedidoDeExportacao, req.body)));
  });
  rota.post('/importar', async (req, res) => {
    res.json(await servico.importar(validar(esquemaPedidoDeImportacao, req.body)));
  });
  return rota;
}
