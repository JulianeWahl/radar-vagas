import { esquemaEnvioCurriculo, TAMANHO_MAXIMO_CURRICULO } from '@radar/contratos';
import express, { Router } from 'express';
import { ErroApi } from '../../infra/erros';
import { lerId, validar } from '../../infra/validar';
import type { ServicoCurriculos } from './servico';

// O arquivo é o próprio corpo da requisição, sem formulário: não precisa de biblioteca,
// e outro site não consegue enviar este tipo sem a permissão do navegador.
const TIPO = 'application/octet-stream';

export function rotaCurriculos(servico: ServicoCurriculos): Router {
  const rota = Router();
  rota.get('/', async (_req, res) => {
    res.json({ curriculos: await servico.listar() });
  });
  rota.post('/', express.raw({ type: TIPO, limit: TAMANHO_MAXIMO_CURRICULO }), async (req, res) => {
    const conteudo: unknown = req.body;
    if (!req.is(TIPO)) throw new ErroApi(415, 'TIPO_NAO_ACEITO', `Envie o arquivo como ${TIPO}.`);
    if (!Buffer.isBuffer(conteudo)) throw new ErroApi(400, 'ARQUIVO_VAZIO', 'O arquivo está vazio.');
    res.status(201).json(await servico.enviar(validar(esquemaEnvioCurriculo, req.query), conteudo));
  });
  rota.get('/:id/arquivo', async (req, res) => {
    const { nome, conteudo } = await servico.baixar(lerId(req));
    res.attachment(nome).set('X-Content-Type-Options', 'nosniff').send(conteudo);
  });
  rota.delete('/:id', async (req, res) => {
    res.json(await servico.apagar(lerId(req)));
  });
  return rota;
}
