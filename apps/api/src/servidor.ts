import { criarApp } from './app';
import { fontes } from './fontes';
import { carregarConfig } from './infra/config';
import { registrarErro } from './infra/logs';
import { criarPrisma } from './infra/prisma';
import { criarRepositorioColetas } from './modulos/coletas/repositorio';
import { criarServicoColetas } from './modulos/coletas/servico';
import { criarRepositorioVagas } from './modulos/vagas/repositorio';
import { criarServicoVagas } from './modulos/vagas/servico';

const config = carregarConfig();
const prisma = criarPrisma(config.urlBanco);
const repositorioVagas = criarRepositorioVagas(prisma);

const app = criarApp({
  verificarBanco: () => prisma.$queryRaw`SELECT 1`,
  vagas: criarServicoVagas(repositorioVagas),
  coletas: criarServicoColetas(fontes, repositorioVagas, criarRepositorioColetas(prisma)),
});

app.listen(config.porta, '127.0.0.1', (erro) => {
  if (erro) {
    registrarErro(`Não foi possível abrir a porta ${config.porta}`, erro);
    process.exit(1);
  }
  console.log(`API em http://127.0.0.1:${config.porta}`);
});
