import {
  esquemaAnotacoes,
  esquemaAutorizacao,
  esquemaCandidaturaDireta,
  esquemaCobranca,
  esquemaEnvioPelaExtensao,
  esquemaFiltroCandidaturas,
  esquemaMudancaStatus,
  esquemaPedidoLocalizador,
} from '@radar/contratos';
import { Router } from 'express';
import { lerId, validar } from '../../infra/validar';
import type { ServicoCandidaturas } from './servico';

export function rotaCandidaturas(servico: ServicoCandidaturas): Router {
  const rota = Router();
  rota.get('/', async (req, res) => {
    res.json(await servico.listar(validar(esquemaFiltroCandidaturas, req.query)));
  });
  rota.get('/:id', async (req, res) => {
    res.json(await servico.detalhar(lerId(req)));
  });
  rota.patch('/:id', async (req, res) => {
    res.json(await servico.anotar(lerId(req), validar(esquemaAnotacoes, req.body).anotacoes));
  });
  rota.post('/:id/status', async (req, res) => {
    res.status(201).json(await servico.mudarStatus(lerId(req), validar(esquemaMudancaStatus, req.body)));
  });
  rota.post('/:id/enviei', async (req, res) => {
    res.status(201).json(await servico.registrarEnvioPelaExtensao(lerId(req), validar(esquemaEnvioPelaExtensao, req.body)));
  });
  rota.post('/:id/desfazer', async (req, res) => {
    await servico.desfazerDireta(lerId(req));
    res.json({});
  });
  rota.post('/:id/cobrancas', async (req, res) => {
    res.status(201).json(await servico.cobrar(lerId(req), validar(esquemaCobranca, req.body)));
  });
  return rota;
}

/** O texto colado pode ter dados de outras pessoas: não fica gravado nem vai para o log. */
export function rotaLocalizador(servico: ServicoCandidaturas): Router {
  const rota = Router();
  rota.post('/', async (req, res) => {
    res.json(await servico.localizar(validar(esquemaPedidoLocalizador, req.body).texto));
  });
  return rota;
}

/** Fica em /api/vagas: autorizar e encerrar são ações sobre a vaga, mas mexem na candidatura dela. */
export function rotaAutorizar(servico: ServicoCandidaturas): Router {
  const rota = Router();
  rota.post('/:id/autorizar', async (req, res) => {
    res.status(201).json(await servico.autorizar(lerId(req), validar(esquemaAutorizacao, req.body)));
  });
  rota.post('/:id/ja-me-candidatei', async (req, res) => {
    res.status(201).json(await servico.registrarDireta(lerId(req), validar(esquemaCandidaturaDireta, req.body)));
  });
  rota.get('/:id/candidaturas-recentes', async (req, res) => {
    res.json(await servico.recentesNaEmpresa(lerId(req)));
  });
  rota.post('/:id/encerrar', async (req, res) => {
    res.json(await servico.encerrarVaga(lerId(req)));
  });
  rota.post('/:id/desfazer-encerramento', async (req, res) => {
    res.json(await servico.desfazerEncerramento(lerId(req)));
  });
  return rota;
}
