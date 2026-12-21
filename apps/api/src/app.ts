import express, { type Express } from 'express';
import { rotaNaoEncontrada, tratarErros } from './infra/erros';
import { exigirJson } from './infra/json';
import { exigirOrigemLocal } from './infra/origem';
import { rotaColetas } from './modulos/coletas/rota';
import type { ServicoColetas } from './modulos/coletas/servico';
import { rotaSaude, type VerificarBanco } from './modulos/saude/rota';
import { rotaVagas } from './modulos/vagas/rota';
import type { ServicoVagas } from './modulos/vagas/servico';

export type Dependencias = {
  verificarBanco: VerificarBanco;
  vagas: ServicoVagas;
  coletas: ServicoColetas;
};

export function criarApp({ verificarBanco, vagas, coletas }: Dependencias): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(exigirOrigemLocal);
  app.use(exigirJson);
  app.use(express.json({ limit: '300kb' }));
  app.use('/saude', rotaSaude(verificarBanco));
  app.use('/api/vagas', rotaVagas(vagas));
  app.use('/api/coletas', rotaColetas(coletas));
  app.use(rotaNaoEncontrada);
  app.use(tratarErros);
  return app;
}
