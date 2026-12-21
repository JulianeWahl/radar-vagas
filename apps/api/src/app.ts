import express, { type Express } from 'express';
import { rotaNaoEncontrada, tratarErros } from './infra/erros';
import { exigirOrigemLocal } from './infra/origem';
import { rotaSaude, type VerificarBanco } from './modulos/saude/rota';

export function criarApp(dependencias: { verificarBanco: VerificarBanco }): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(exigirOrigemLocal);
  app.use('/saude', rotaSaude(dependencias.verificarBanco));
  app.use(rotaNaoEncontrada);
  app.use(tratarErros);
  return app;
}
