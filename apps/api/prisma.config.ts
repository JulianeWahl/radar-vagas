import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'prisma/config';

const arquivoEnv = resolve(import.meta.dirname, '../../.env');
if (existsSync(arquivoEnv)) process.loadEnvFile(arquivoEnv);

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Vazio é aceito porque "prisma generate" roda no npm install, antes de existir o .env.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
