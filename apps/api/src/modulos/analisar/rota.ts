import { esquemaTextoParaAnalisar, esquemaVagaParaSalvar, TAMANHO_MAXIMO_IMAGEM } from '@radar/contratos';
import express, { Router } from 'express';
import { ErroApi } from '../../infra/erros';
import { validar } from '../../infra/validar';
import type { ServicoAnalise } from './servico';

// A imagem é o próprio corpo da requisição, como o currículo: outro site não consegue enviar este tipo sem a permissão do navegador.
const TIPO = 'application/octet-stream';

/** Antes de exigirJson, como a rota de currículos: a imagem não vem em JSON. */
export function rotaImagemParaAnalisar(servico: Pick<ServicoAnalise, 'lerImagem'>): Router {
  const rota = Router();
  rota.post('/imagem', express.raw({ type: TIPO, limit: TAMANHO_MAXIMO_IMAGEM }), async (req, res) => {
    const conteudo: unknown = req.body;
    if (!req.is(TIPO)) throw new ErroApi(415, 'TIPO_NAO_ACEITO', `Envie a imagem como ${TIPO}.`);
    if (!Buffer.isBuffer(conteudo) || conteudo.length === 0) throw new ErroApi(400, 'IMAGEM_VAZIA', 'A imagem está vazia.');
    res.json(await servico.lerImagem(conteudo));
  });
  return rota;
}

export function rotaAnalisar(servico: Omit<ServicoAnalise, 'lerImagem'>): Router {
  const rota = Router();
  rota.post('/', async (req, res) => {
    res.json(await servico.analisar(validar(esquemaTextoParaAnalisar, req.body).texto));
  });
  rota.post('/salvar', async (req, res) => {
    const salva = await servico.salvar(validar(esquemaVagaParaSalvar, req.body));
    res.status(salva.jaExistia ? 200 : 201).json(salva);
  });
  return rota;
}
