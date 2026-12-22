import { esquemaEdicaoRespostaSalva, esquemaNovaRespostaSalva } from '@radar/contratos';
import { Router } from 'express';
import { ErroApi } from '../../infra/erros';
import { lerId, validar } from '../../infra/validar';
import type { RepositorioRespostasSalvas } from './repositorio';

const SUMIU = () => new ErroApi(404, 'RESPOSTA_NAO_ENCONTRADA', 'Esta resposta salva não existe mais.');

export function rotaRespostasSalvas(repositorio: RepositorioRespostasSalvas): Router {
  const rota = Router();
  rota.get('/', async (_req, res) => {
    res.json({ respostas: await repositorio.listar() });
  });
  rota.post('/', async (req, res) => {
    res.status(201).json(await repositorio.salvar(validar(esquemaNovaRespostaSalva, req.body)));
  });
  rota.patch('/:id', async (req, res) => {
    const editada = await repositorio.editar(lerId(req), validar(esquemaEdicaoRespostaSalva, req.body).texto);
    if (!editada) throw SUMIU();
    res.json(editada);
  });
  rota.delete('/:id', async (req, res) => {
    if (!(await repositorio.apagar(lerId(req)))) throw SUMIU();
    res.json({});
  });
  return rota;
}
