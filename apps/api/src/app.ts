import express, { type Express } from 'express';
import { rotaNaoEncontrada, tratarErros } from './infra/erros';
import { exigirJson } from './infra/json';
import { exigirOrigemLocal } from './infra/origem';
import { rotaAlertas } from './modulos/alertas/rota';
import type { LeitorDeAlertas } from './modulos/alertas/servico';
import { rotaAutorizar, rotaCandidaturas, rotaLocalizador } from './modulos/candidaturas/rota';
import type { ServicoCandidaturas } from './modulos/candidaturas/servico';
import { rotaColetas } from './modulos/coletas/rota';
import type { ServicoColetas } from './modulos/coletas/servico';
import { rotaCurriculos } from './modulos/curriculos/rota';
import type { ServicoCurriculos } from './modulos/curriculos/servico';
import { rotaExtensao } from './modulos/extensao/rota';
import type { ServicoExtensao } from './modulos/extensao/servico';
import { rotaEmpresas } from './modulos/empresas/rota';
import type { ServicoEmpresas } from './modulos/empresas/servico';
import { rotaGmail } from './modulos/gmail/rota';
import type { ServicoGmail } from './modulos/gmail/servico';
import { rotaPerfil } from './modulos/perfil/rota';
import type { ServicoPerfil } from './modulos/perfil/servico';
import { rotaRespostas } from './modulos/respostas/rota';
import type { ServicoRespostas } from './modulos/respostas/servico';
import { rotaSaude, type VerificarBanco } from './modulos/saude/rota';
import { rotaTop } from './modulos/top/rota';
import type { ServicoTop } from './modulos/top/servico';
import { rotaVagas } from './modulos/vagas/rota';
import type { ServicoVagas } from './modulos/vagas/servico';

export type Dependencias = {
  verificarBanco: VerificarBanco;
  vagas: ServicoVagas;
  coletas: ServicoColetas;
  perfil: ServicoPerfil;
  respostas: ServicoRespostas;
  curriculos: ServicoCurriculos;
  empresas: ServicoEmpresas;
  candidaturas: ServicoCandidaturas;
  gmail: ServicoGmail;
  alertas: Pick<LeitorDeAlertas, 'resumo'>;
  top: ServicoTop;
  extensao: ServicoExtensao;
};

export function criarApp(servicos: Dependencias, portaSite = 5173): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(exigirOrigemLocal(portaSite));
  // Antes de exigirJson: esta rota recebe arquivo e confere o tipo sozinha.
  app.use('/api/curriculos', rotaCurriculos(servicos.curriculos));
  app.use(exigirJson);
  app.use(express.json({ limit: '300kb' }));
  app.use('/saude', rotaSaude(servicos.verificarBanco));
  app.use('/api/vagas', rotaVagas(servicos.vagas));
  app.use('/api/vagas', rotaRespostas(servicos.respostas));
  app.use('/api/vagas', rotaAutorizar(servicos.candidaturas));
  app.use('/api/candidaturas', rotaCandidaturas(servicos.candidaturas));
  app.use('/api/localizador', rotaLocalizador(servicos.candidaturas));
  app.use('/api/perfil', rotaPerfil(servicos.perfil));
  app.use('/api/coletas', rotaColetas(servicos.coletas));
  app.use('/api/empresas', rotaEmpresas(servicos.empresas));
  app.use('/api/gmail', rotaGmail(servicos.gmail));
  app.use('/api/alertas', rotaAlertas(servicos.alertas));
  app.use('/api/top', rotaTop(servicos.top));
  app.use('/api/extensao', rotaExtensao(servicos.extensao));
  app.use(rotaNaoEncontrada);
  app.use(tratarErros);
  return app;
}
