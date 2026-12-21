import { criarApp } from './app';
import { carregarConfig } from './infra/config';
import { registrarErro } from './infra/logs';
import { criarPrisma } from './infra/prisma';

const config = carregarConfig();
const prisma = criarPrisma(config.urlBanco);
const app = criarApp({ verificarBanco: () => prisma.$queryRaw`SELECT 1` });

app.listen(config.porta, '127.0.0.1', (erro) => {
  if (erro) {
    registrarErro(`Não foi possível abrir a porta ${config.porta}`, erro);
    process.exit(1);
  }
  console.log(`API em http://127.0.0.1:${config.porta}`);
});
