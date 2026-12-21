import { criarApp } from './app';
import { fontes } from './fontes';
import { carregarConfig } from './infra/config';
import { registrarErro } from './infra/logs';
import { criarPrisma } from './infra/prisma';
import { criarAvaliarVagas } from './modulos/avaliacao/servico';
import { criarRepositorioColetas } from './modulos/coletas/repositorio';
import { criarServicoColetas } from './modulos/coletas/servico';
import { criarRepositorioPerfil } from './modulos/perfil/repositorio';
import { criarRepositorioVagas } from './modulos/vagas/repositorio';
import { criarServicoVagas } from './modulos/vagas/servico';

const config = carregarConfig();
const prisma = criarPrisma(config.urlBanco);
const repositorioVagas = criarRepositorioVagas(prisma);
const avaliar = criarAvaliarVagas(prisma, criarRepositorioPerfil(prisma));

const app = criarApp({
  verificarBanco: () => prisma.$queryRaw`SELECT 1`,
  vagas: criarServicoVagas(repositorioVagas, avaliar),
  coletas: criarServicoColetas(fontes, repositorioVagas, criarRepositorioColetas(prisma), avaliar),
});

app.listen(config.porta, '127.0.0.1', (erro) => {
  if (erro) {
    registrarErro(`Não foi possível abrir a porta ${config.porta}`, erro);
    process.exit(1);
  }
  console.log(`API em http://127.0.0.1:${config.porta}`);
});

// Os pesos podem ter mudado desde a última vez que a API subiu.
try {
  if ((await avaliar()) === null) console.log('Ainda não há perfil, então as vagas ficam sem nota. Veja o README.');
} catch (erro) {
  registrarErro('Não foi possível recalcular as notas', erro);
}
