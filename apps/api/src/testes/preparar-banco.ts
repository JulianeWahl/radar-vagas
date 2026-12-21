import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { urlBancoDeTeste } from './url-banco';

// "migrate deploy" cria o banco se ele não existir e aplica as mesmas migrações do banco real.
export default function preparar(): void {
  const prisma = createRequire(import.meta.url).resolve('prisma/build/index.js');
  execFileSync(process.execPath, [prisma, 'migrate', 'deploy'], {
    cwd: resolve(import.meta.dirname, '../..'),
    env: { ...process.env, DATABASE_URL: urlBancoDeTeste() },
    stdio: 'pipe',
  });
}
