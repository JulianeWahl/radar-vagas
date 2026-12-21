import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { esquemaPerfil } from '@radar/contratos';
import { carregarConfig } from '../infra/config';
import { criarPrisma } from '../infra/prisma';
import { criarAvaliarVagas } from '../modulos/avaliacao/servico';
import { criarRepositorioPerfil } from '../modulos/perfil/repositorio';

const arquivo = resolve(import.meta.dirname, '../../perfil-demo.json');
const perfil = esquemaPerfil.parse(JSON.parse(readFileSync(arquivo, 'utf8')));
const prisma = criarPrisma(carregarConfig().urlBanco);
const perfis = criarRepositorioPerfil(prisma);
try {
  if (await perfis.ler()) {
    console.error('Já existe um perfil no banco. O perfil de demonstração não o substitui.');
    process.exitCode = 1;
  } else {
    await perfis.salvar(perfil);
    const mudaram = await criarAvaliarVagas(prisma, perfis)();
    console.log(`Perfil "${perfil.nome}" salvo. Vagas com nota nova: ${mudaram ?? 0}.`);
  }
} finally {
  await prisma.$disconnect();
}
