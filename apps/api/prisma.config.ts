import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'prisma/config';
import { recusarNoBancoReal } from './src/infra/trava-do-prisma';

const arquivoEnv = resolve(import.meta.dirname, '../../.env');
if (existsSync(arquivoEnv)) process.loadEnvFile(arquivoEnv);

// Trava do banco real: migrate dev, migrate reset, db push e afins não rodam no radar_vagas.
const recusa = recusarNoBancoReal(process.argv.slice(2), process.env.DATABASE_URL ?? '');
if (recusa) {
  console.error(recusa);
  process.exit(1);
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Vazio é aceito porque "prisma generate" roda no npm install, antes de existir o .env.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
